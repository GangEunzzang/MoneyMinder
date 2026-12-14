package com.moneyminder.domain.sharing.home;

import static org.assertj.core.api.Assertions.assertThat;

import com.moneyminder.AuthHelper;
import com.moneyminder.ControllerTest;
import com.moneyminder.domain.account.auth.adapter.out.persistence.redis.repository.WithdrawnUserRedisRepository;
import com.moneyminder.domain.account.user.application.port.out.UserRepository;
import com.moneyminder.domain.account.user.domain.User;
import com.moneyminder.domain.ledger.category.domain.type.DefaultCategory;
import com.moneyminder.domain.sharing.share.ShareFixture;
import com.moneyminder.global.config.ClockConfig;
import com.moneyminder.global.exception.ResultCode;
import io.restassured.RestAssured;
import io.restassured.http.ContentType;
import io.restassured.response.ExtractableResponse;
import io.restassured.response.Response;
import io.restassured.specification.RequestSpecification;
import java.time.LocalDate;
import java.time.YearMonth;
import java.util.HashMap;
import java.util.Map;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.http.HttpStatus;

class GroupHomeControllerTest extends ControllerTest {

    private static final String RECORDS = "/api/v1/account-books";
    private static final String GROUPS = "/api/v1/share-groups";

    @Autowired
    private UserRepository userRepository;

    @Autowired
    private ShareFixture fixture;

    @Autowired
    private WithdrawnUserRedisRepository withdrawnUserRedisRepository;

    private final LocalDate today = LocalDate.now(ClockConfig.SERVICE_ZONE);
    private final YearMonth thisMonth = YearMonth.from(today);
    private Long jimin;
    private Long minsu;
    private Long stranger;
    private Long groupId;
    private String food;
    private String salary;

    @BeforeEach
    void setUpGroup() {
        fixture.awaitEvents();
        withdrawnUserRedisRepository.deleteAll();
        jimin = 가입("jimin@moneyminder.com");
        minsu = 가입("minsu@moneyminder.com");
        stranger = 가입("stranger@moneyminder.com");
        groupId = fixture.group(jimin, minsu);
        food = fixture.defaultCategory(DefaultCategory.FOOD);
        salary = fixture.defaultCategory(DefaultCategory.SALARY);
    }

    @DisplayName("그룹 홈은 이름 · 멤버 · 내 역할 · 예산 · 최근 지출 · 내 자동 공유 카드를 주고, 기록에는 메모 · 결제수단이 없다.")
    @Test
    void whenHome_thenScreenFields() {
        Long card = fixture.card(jimin);
        요청(jimin).body(Map.of("groupId", groupId)).when()
                .put("/api/v1/payment-methods/" + card + "/auto-share").then().extract();
        예산_정하기(jimin, Map.of("amount", 1_500_000));
        공유(minsu, food, 186_400);
        공유(jimin, salary, 30_000);

        ExtractableResponse<Response> home = 그룹_홈(jimin);
        Map<String, Object> recent = home.jsonPath().getMap("data.recentExpenses[0]");

        assertThat(home.statusCode()).isEqualTo(HttpStatus.OK.value());
        assertThat(home.jsonPath().getString("data.name")).isEqualTo("그룹" + jimin);
        assertThat(home.jsonPath().getString("data.myRole")).isEqualTo("ADMIN");
        assertThat(home.jsonPath().getInt("data.memberCount")).isEqualTo(2);
        assertThat(home.jsonPath().getList("data.members.role")).containsExactly("ADMIN", "MEMBER");
        assertThat(home.jsonPath().getList("data.members.nickname")).doesNotContainNull();
        assertThat(home.jsonPath().getList("data.members.guest")).containsExactly(false, false);
        assertThat(home.jsonPath().getLong("data.budget.amount")).isEqualTo(1_500_000L);
        assertThat(home.jsonPath().getLong("data.budget.spent")).isEqualTo(186_400L);
        assertThat(home.jsonPath().getLong("data.budget.remaining")).isEqualTo(1_313_600L);
        assertThat(home.jsonPath().getList("data.recentExpenses")).hasSize(1);
        assertThat(recent).containsKeys("accountId", "amount", "transactionDate", "categoryCode", "categoryName",
                "categoryType", "merchant", "sharerUserId", "sharerName");
        assertThat(recent).doesNotContainKeys("memo", "paymentMethodId", "paymentMethodName");
        assertThat(home.jsonPath().getList("data.autoShareCards.paymentMethodId", Long.class)).containsExactly(card);
        assertThat(home.jsonPath().getList("data.sharedAssets")).isEmpty();
        assertThat(그룹_홈(minsu).jsonPath().getList("data.autoShareCards")).isEmpty();
    }

    @DisplayName("내 그룹 목록은 이번 달 예산이 있으면 남은 예산을, 없으면 비운 값을 준다.")
    @Test
    void whenMyGroups_thenRemainingBudget() {
        Long noBudget = fixture.group(jimin);
        예산_정하기(jimin, Map.of("amount", 1_500_000));
        공유(minsu, food, 750_000);
        공유(jimin, salary, 30_000);

        ExtractableResponse<Response> response = 요청(jimin).when().get(GROUPS).then().extract();

        assertThat(response.statusCode()).isEqualTo(HttpStatus.OK.value());
        assertThat(response.jsonPath().getList("data.groupId", Long.class)).containsExactly(groupId, noBudget);
        assertThat(response.jsonPath().getList("data.memberCount")).containsExactly(2, 1);
        assertThat(response.jsonPath().getList("data.myRole")).containsExactly("ADMIN", "ADMIN");
        assertThat(response.jsonPath().getLong("data[0].remainingBudget")).isEqualTo(750_000L);
        assertThat(response.jsonPath().getString("data[1].remainingBudget")).isNull();
    }

    @DisplayName("멤버는 그룹 홈에서 공유한 자산의 이름 · 금액 · 기준일 · 종류 · 주인만 보고, 공유 안 한 자산과 지운 자산은 안 보인다.")
    @Test
    void whenAssetsShared_thenMembersSeeOnlySharedFields() {
        long parking = 자산_만들기(jimin, "내 파킹통장", 1_240_000, "BANK");
        long hidden = 자산_만들기(jimin, "비상금", 500_000, "CASH");
        long minsuAsset = 자산_만들기(minsu, "민수 청약통장", 3_000_000, "SAVINGS");
        요청(jimin).when().put("/api/v1/assets/" + parking + "/shares/" + groupId).then().extract();
        요청(minsu).when().put("/api/v1/assets/" + minsuAsset + "/shares/" + groupId).then().extract();

        ExtractableResponse<Response> home = 그룹_홈(minsu);
        Map<String, Object> first = home.jsonPath().getMap("data.sharedAssets[0]");
        요청(jimin).when().delete("/api/v1/assets/" + parking).then().extract();
        fixture.awaitEvents();
        ExtractableResponse<Response> afterDelete = 그룹_홈(minsu);

        assertThat(home.jsonPath().getList("data.sharedAssets.assetId", Long.class))
                .containsExactly(parking, minsuAsset)
                .doesNotContain(hidden);
        assertThat(first).containsOnlyKeys("assetId", "name", "amount", "asOf", "kind", "ownerUserId", "ownerName");
        assertThat(first).containsEntry("name", "내 파킹통장").containsEntry("kind", "BANK")
                .containsEntry("asOf", "2026-12-01");
        assertThat(home.jsonPath().getLong("data.sharedAssets[0].amount")).isEqualTo(1_240_000L);
        assertThat(home.jsonPath().getLong("data.sharedAssets[0].ownerUserId")).isEqualTo(jimin);
        assertThat(home.jsonPath().getString("data.sharedAssets[0].ownerName")).isNotNull();
        assertThat(home.jsonPath().getMap("data")).doesNotContainKeys("assetTotal", "sharedAssetTotal");
        assertThat(afterDelete.jsonPath().getList("data.sharedAssets.assetId", Long.class))
                .containsExactly(minsuAsset);
        assertThat(그룹_홈(stranger).statusCode()).isEqualTo(HttpStatus.NOT_FOUND.value());
    }

    @DisplayName("그룹 홈 멤버는 기기 계정(게스트)인지 알려준다.")
    @Test
    void whenGuestMember_thenMarkedGuest() {
        Long guest = 가입("device-5678@moneyminder.local");
        groupId = fixture.group(jimin, minsu, guest);

        ExtractableResponse<Response> home = 그룹_홈(guest);

        assertThat(home.jsonPath().getList("data.members.guest")).containsExactly(false, false, true);
        assertThat(home.jsonPath().getMap("data.members[2]")).containsOnlyKeys("userId", "nickname", "role", "guest");
    }

    @DisplayName("멤버가 아니면 그룹 홈은 없는 그룹으로 답하고, 달을 빼먹으면 잘못된 요청이다.")
    @Test
    void whenNotMemberOrNoYear_thenRejected() {
        ExtractableResponse<Response> outsider = 그룹_홈(stranger);
        int noYear = 요청(jimin).queryParam("month", 1).when().get(GROUPS + "/" + groupId + "/home")
                .then().extract().statusCode();

        assertThat(outsider.statusCode()).isEqualTo(HttpStatus.NOT_FOUND.value());
        assertThat(outsider.jsonPath().getString("message")).isEqualTo(ResultCode.SHARE_GROUP_NOT_FOUND.getMessage());
        assertThat(noYear).isEqualTo(HttpStatus.BAD_REQUEST.value());
    }

    private Long 가입(String email) {
        return userRepository.save(User.normalCreate(email, "가입자", "hashed")).getId();
    }

    private void 공유(Long userId, String categoryCode, long amount) {
        Map<String, Object> body = new HashMap<>();
        body.put("amount", amount);
        body.put("categoryCode", categoryCode);
        body.put("transactionDate", today.toString());
        body.put("memo", "비밀 메모");
        body.put("merchant", "가게");
        long accountId = 요청(userId).body(body).when().post(RECORDS).then().extract().jsonPath()
                .getLong("data.accountId");
        fixture.awaitEvents();
        요청(userId).body(Map.of("groupId", groupId)).when().put(RECORDS + "/" + accountId + "/share").then().extract();
    }

    private long 자산_만들기(Long userId, String name, long amount, String kind) {
        return 요청(userId).body(Map.of("name", name, "amount", amount, "asOf", "2026-12-01", "kind", kind))
                .when().post("/api/v1/assets").then().extract().jsonPath().getLong("data.assetId");
    }

    private ExtractableResponse<Response> 예산_정하기(Long userId, Map<String, Object> body) {
        return 요청(userId).body(body).when().put(budgetUrl()).then().extract();
    }

    private ExtractableResponse<Response> 예산_화면(Long userId) {
        return 요청(userId).when().get(budgetUrl()).then().extract();
    }

    private ExtractableResponse<Response> 그룹_홈(Long userId) {
        return 요청(userId).queryParam("year", thisMonth.getYear()).queryParam("month", thisMonth.getMonthValue())
                .when().get(GROUPS + "/" + groupId + "/home").then().extract();
    }

    private String budgetUrl() {
        return GROUPS + "/" + groupId + "/budgets/" + thisMonth;
    }

    private RequestSpecification 요청(Long userId) {
        return RestAssured.given()
                .header("Authorization", "Bearer " + AuthHelper.getAccessToken(userId))
                .contentType(ContentType.JSON);
    }
}

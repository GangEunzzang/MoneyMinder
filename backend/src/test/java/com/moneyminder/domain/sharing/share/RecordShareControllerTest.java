package com.moneyminder.domain.sharing.share;

import static org.assertj.core.api.Assertions.assertThat;

import com.moneyminder.AuthHelper;
import com.moneyminder.ControllerTest;
import com.moneyminder.domain.account.auth.adapter.out.persistence.redis.repository.WithdrawnUserRedisRepository;
import com.moneyminder.domain.account.user.application.port.out.UserRepository;
import com.moneyminder.domain.account.user.domain.User;
import com.moneyminder.domain.ledger.category.domain.type.CategoryType;
import com.moneyminder.global.config.ClockConfig;
import com.moneyminder.global.exception.ResultCode;
import io.restassured.RestAssured;
import io.restassured.http.ContentType;
import io.restassured.response.ExtractableResponse;
import io.restassured.response.Response;
import io.restassured.specification.RequestSpecification;
import java.time.LocalDate;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.http.HttpStatus;

class RecordShareControllerTest extends ControllerTest {

    private static final String RECORDS = "/api/v1/account-books";
    private static final String GROUPS = "/api/v1/share-groups";
    private static final String CARDS = "/api/v1/payment-methods";

    @Autowired
    private UserRepository userRepository;

    @Autowired
    private ShareFixture fixture;

    @Autowired
    private WithdrawnUserRedisRepository withdrawnUserRedisRepository;

    private final LocalDate today = LocalDate.now(ClockConfig.SERVICE_ZONE);
    private Long jimin;
    private Long minsu;
    private Long stranger;
    private Long groupId;
    private String expense;
    private String income;

    @BeforeEach
    void setUpGroup() {
        fixture.awaitEvents();
        withdrawnUserRedisRepository.deleteAll();
        jimin = 가입("jimin@moneyminder.com");
        minsu = 가입("minsu@moneyminder.com");
        stranger = 가입("stranger@moneyminder.com");
        groupId = fixture.group(jimin, minsu);
        expense = fixture.category(jimin, CategoryType.EXPENSE);
        income = fixture.category(jimin, CategoryType.INCOME);
    }

    @DisplayName("내 기록을 공유하고, 상태를 보고, 끄면 꺼진 상태로 보인다.")
    @Test
    void whenShareGetOptOut_thenStates() {
        long accountId = 기록(jimin, expense, null, false);

        ExtractableResponse<Response> shared = 공유(jimin, accountId, groupId);
        ExtractableResponse<Response> read = 요청(jimin).when().get(shareUrl(accountId)).then().extract();
        int optOut = 요청(jimin).when().delete(shareUrl(accountId)).then().extract().statusCode();
        ExtractableResponse<Response> afterOptOut = 요청(jimin).when().get(shareUrl(accountId)).then().extract();

        assertThat(shared.statusCode()).isEqualTo(HttpStatus.OK.value());
        assertThat(shared.jsonPath().getBoolean("data.shared")).isTrue();
        assertThat(shared.jsonPath().getLong("data.groupId")).isEqualTo(groupId);
        assertThat(shared.jsonPath().getString("data.groupName")).isEqualTo("그룹" + jimin);
        assertThat(shared.jsonPath().getString("data.state")).isEqualTo("SHARED");
        assertThat(shared.jsonPath().getString("data.via")).isEqualTo("MANUAL");
        assertThat(read.jsonPath().getBoolean("data.shared")).isTrue();
        assertThat(optOut).isEqualTo(HttpStatus.OK.value());
        assertThat(afterOptOut.jsonPath().getBoolean("data.shared")).isFalse();
        assertThat(afterOptOut.jsonPath().getString("data.state")).isEqualTo("OPTED_OUT");
    }

    @DisplayName("남의 기록은 공유 · 끄기 · 상태 보기를 할 수 없고, 없는 기록은 찾을 수 없다고 답한다.")
    @Test
    void whenNotOwner_thenForbidden() {
        long accountId = 기록(jimin, expense, null, false);

        ExtractableResponse<Response> share = 공유(minsu, accountId, groupId);
        ExtractableResponse<Response> optOut = 요청(minsu).when().delete(shareUrl(accountId)).then().extract();
        ExtractableResponse<Response> read = 요청(minsu).when().get(shareUrl(accountId)).then().extract();
        ExtractableResponse<Response> missing = 공유(jimin, accountId + 100, groupId);

        for (ExtractableResponse<Response> response : List.of(share, optOut, read)) {
            assertThat(response.statusCode()).isEqualTo(HttpStatus.FORBIDDEN.value());
            assertThat(response.jsonPath().getString("message"))
                    .isEqualTo(ResultCode.ACCOUNT_BOOK_FORBIDDEN.getMessage());
        }
        assertThat(missing.statusCode()).isEqualTo(HttpStatus.NOT_FOUND.value());
        assertThat(missing.jsonPath().getString("message")).isEqualTo(ResultCode.ACCOUNT_BOOK_NOT_FOUND.getMessage());
    }

    @DisplayName("멤버가 아닌 그룹에는 공유할 수 없고, 그룹을 빼먹으면 잘못된 요청이다.")
    @Test
    void whenNotMemberOrNoGroup_thenRejected() {
        long accountId = 기록(jimin, expense, null, false);
        Long strangerGroup = fixture.group(stranger);

        ExtractableResponse<Response> notMember = 공유(jimin, accountId, strangerGroup);
        int noGroup = 요청(jimin).body(Map.of()).when().put(shareUrl(accountId)).then().extract().statusCode();

        assertThat(notMember.statusCode()).isEqualTo(HttpStatus.NOT_FOUND.value());
        assertThat(notMember.jsonPath().getString("message")).isEqualTo(ResultCode.SHARE_GROUP_NOT_FOUND.getMessage());
        assertThat(noGroup).isEqualTo(HttpStatus.BAD_REQUEST.value());
    }

    @DisplayName("확인이 필요한 기록은 확인하기 전까지 공유할 수 없다고 알린다.")
    @Test
    void whenNeedsReview_thenConflict() {
        long accountId = 기록(jimin, expense, null, true);

        ExtractableResponse<Response> rejected = 공유(jimin, accountId, groupId);
        요청(jimin).when().put(RECORDS + "/" + accountId + "/reviewed").then().extract();
        ExtractableResponse<Response> afterReview = 공유(jimin, accountId, groupId);

        assertThat(rejected.statusCode()).isEqualTo(HttpStatus.CONFLICT.value());
        assertThat(rejected.jsonPath().getString("message"))
                .isEqualTo(ResultCode.RECORD_SHARE_NEEDS_REVIEW.getMessage());
        assertThat(afterReview.statusCode()).isEqualTo(HttpStatus.OK.value());
    }

    @DisplayName("멤버는 그룹 내역에서 공유한 지출 · 수입을 보고, 메모 · 결제수단 필드는 아예 없다.")
    @Test
    void whenMemberReadsRecords_thenNoMemoOrPaymentFields() {
        Long card = fixture.card(jimin);
        long spent = 기록(jimin, expense, card, false);
        long earned = 기록(jimin, income, null, false);
        공유(jimin, spent, groupId);
        공유(jimin, earned, groupId);

        ExtractableResponse<Response> response = 그룹_내역(minsu, today.getYear(), today.getMonthValue());

        assertThat(response.statusCode()).isEqualTo(HttpStatus.OK.value());
        assertThat(response.jsonPath().getList("data.accountId", Long.class)).containsExactly(earned, spent);
        assertThat(response.jsonPath().getList("data.categoryType")).containsExactly("INCOME", "EXPENSE");
        Map<String, Object> first = response.jsonPath().getMap("data[0]");
        assertThat(first).containsOnlyKeys("accountId", "amount", "transactionDate", "categoryCode", "categoryName",
                "categoryType", "defaultCategory", "merchant", "sharerUserId", "sharerName");
        assertThat(response.asString()).doesNotContain("memo", "paymentMethod", "비밀 메모");
        assertThat(first.get("sharerName")).isEqualTo("사용자 %04d".formatted(jimin));
    }

    @DisplayName("멤버가 아니면 그룹 내역은 없는 그룹으로 답하고, 달이 틀리면 잘못된 요청이다.")
    @Test
    void whenStrangerOrBadMonth_thenRejected() {
        ExtractableResponse<Response> strangerReads = 그룹_내역(stranger, today.getYear(), today.getMonthValue());
        int badMonth = 그룹_내역(minsu, today.getYear(), 13).statusCode();
        int noYear = 요청(minsu).queryParam("month", 1).when().get(GROUPS + "/" + groupId + "/records")
                .then().extract().statusCode();

        assertThat(strangerReads.statusCode()).isEqualTo(HttpStatus.NOT_FOUND.value());
        assertThat(strangerReads.jsonPath().getString("message"))
                .isEqualTo(ResultCode.SHARE_GROUP_NOT_FOUND.getMessage());
        assertThat(badMonth).isEqualTo(HttpStatus.BAD_REQUEST.value());
        assertThat(noYear).isEqualTo(HttpStatus.BAD_REQUEST.value());
    }

    @DisplayName("카드 자동 공유 상태를 보고, 미리 보고 켜면 이번 달 기록이 공유되고, 끄면 꺼진 상태로 보인다.")
    @Test
    void whenAutoShare_thenPreviewTurnOnOff() {
        Long card = fixture.card(jimin);
        long spent = 기록(jimin, expense, card, false);
        기록(jimin, expense, card, true);
        기록(jimin, income, card, false);

        ExtractableResponse<Response> beforeOn = 요청(jimin).when().get(autoShareUrl(card)).then().extract();
        ExtractableResponse<Response> preview = 요청(jimin).queryParam("groupId", groupId)
                .when().get(autoShareUrl(card) + "/previews").then().extract();
        ExtractableResponse<Response> turnOn = 요청(jimin).body(Map.of("groupId", groupId, "includeThisMonth", true))
                .when().put(autoShareUrl(card)).then().extract();
        ExtractableResponse<Response> afterOn = 요청(jimin).when().get(autoShareUrl(card)).then().extract();
        ExtractableResponse<Response> records = 그룹_내역(minsu, today.getYear(), today.getMonthValue());
        int turnOff = 요청(jimin).when().delete(autoShareUrl(card)).then().extract().statusCode();
        ExtractableResponse<Response> afterOff = 요청(jimin).when().get(autoShareUrl(card)).then().extract();

        assertThat(beforeOn.statusCode()).isEqualTo(HttpStatus.OK.value());
        assertThat(beforeOn.jsonPath().getLong("data.paymentMethodId")).isEqualTo(card);
        assertThat(beforeOn.jsonPath().getBoolean("data.enabled")).isFalse();
        assertThat(beforeOn.jsonPath().getString("data.groupId")).isNull();
        assertThat(beforeOn.jsonPath().getString("data.groupName")).isNull();
        assertThat(afterOn.jsonPath().getBoolean("data.enabled")).isTrue();
        assertThat(afterOn.jsonPath().getLong("data.groupId")).isEqualTo(groupId);
        assertThat(afterOn.jsonPath().getString("data.groupName")).isEqualTo("그룹" + jimin);
        assertThat(afterOff.jsonPath().getBoolean("data.enabled")).isFalse();
        assertThat(preview.statusCode()).isEqualTo(HttpStatus.OK.value());
        assertThat(preview.jsonPath().getInt("data.count")).isEqualTo(1);
        assertThat(preview.jsonPath().getLong("data.totalAmount")).isEqualTo(10_000L);
        assertThat(turnOn.statusCode()).isEqualTo(HttpStatus.OK.value());
        assertThat(turnOn.jsonPath().getLong("data.groupId")).isEqualTo(groupId);
        assertThat(turnOn.jsonPath().getInt("data.sharedThisMonth")).isEqualTo(1);
        assertThat(records.jsonPath().getList("data.accountId", Long.class)).containsExactly(spent);
        assertThat(turnOff).isEqualTo(HttpStatus.OK.value());
        assertThat(fixture.ruleCount(card)).isZero();
    }

    @DisplayName("남의 카드 · 없는 카드에는 자동 공유를 걸거나 볼 수 없고, 멤버가 아닌 그룹으로도 걸 수 없다.")
    @Test
    void whenAutoShareNotOwnerOrNotMember_thenRejected() {
        Long card = fixture.card(jimin);
        Long strangerGroup = fixture.group(stranger);

        ExtractableResponse<Response> notOwner = 요청(minsu).body(Map.of("groupId", groupId))
                .when().put(autoShareUrl(card)).then().extract();
        ExtractableResponse<Response> notOwnerOff = 요청(minsu).when().delete(autoShareUrl(card)).then().extract();
        ExtractableResponse<Response> notOwnerRead = 요청(minsu).when().get(autoShareUrl(card)).then().extract();
        ExtractableResponse<Response> notOwnerPreview = 요청(minsu).queryParam("groupId", groupId)
                .when().get(autoShareUrl(card) + "/previews").then().extract();
        ExtractableResponse<Response> missing = 요청(jimin).body(Map.of("groupId", groupId))
                .when().put(autoShareUrl(card + 100)).then().extract();
        ExtractableResponse<Response> notMember = 요청(jimin).body(Map.of("groupId", strangerGroup))
                .when().put(autoShareUrl(card)).then().extract();
        ExtractableResponse<Response> notMemberPreview = 요청(jimin).queryParam("groupId", strangerGroup)
                .when().get(autoShareUrl(card) + "/previews").then().extract();
        int noGroupPreview = 요청(jimin).when().get(autoShareUrl(card) + "/previews").then().extract().statusCode();

        for (ExtractableResponse<Response> response : List.of(notOwner, notOwnerOff, notOwnerRead, notOwnerPreview)) {
            assertThat(response.statusCode()).isEqualTo(HttpStatus.FORBIDDEN.value());
            assertThat(response.jsonPath().getString("message"))
                    .isEqualTo(ResultCode.PAYMENT_METHOD_FORBIDDEN.getMessage());
        }
        assertThat(missing.statusCode()).isEqualTo(HttpStatus.NOT_FOUND.value());
        assertThat(missing.jsonPath().getString("message")).isEqualTo(ResultCode.PAYMENT_METHOD_NOT_FOUND.getMessage());
        for (ExtractableResponse<Response> response : List.of(notMember, notMemberPreview)) {
            assertThat(response.statusCode()).isEqualTo(HttpStatus.NOT_FOUND.value());
            assertThat(response.jsonPath().getString("message"))
                    .isEqualTo(ResultCode.SHARE_GROUP_NOT_FOUND.getMessage());
        }
        assertThat(noGroupPreview).isEqualTo(HttpStatus.BAD_REQUEST.value());
        assertThat(fixture.ruleCount(card)).isZero();
    }

    @DisplayName("로그인하지 않으면 공유 API 를 쓸 수 없다.")
    @Test
    void whenNoToken_thenUnauthorized() {
        int share = RestAssured.given().when().get(shareUrl(1L)).then().extract().statusCode();
        int records = RestAssured.given().when().get(GROUPS + "/" + groupId + "/records?year=2026&month=1")
                .then().extract().statusCode();
        int autoShare = RestAssured.given().when().delete(autoShareUrl(1L)).then().extract().statusCode();

        assertThat(List.of(share, records, autoShare)).containsOnly(HttpStatus.UNAUTHORIZED.value());
    }

    private Long 가입(String email) {
        return userRepository.save(User.normalCreate(email, "가입자", "hashed")).getId();
    }

    private long 기록(Long userId, String categoryCode, Long cardId, boolean needsReview) {
        Map<String, Object> body = new HashMap<>();
        body.put("amount", 10_000);
        body.put("categoryCode", categoryCode);
        body.put("transactionDate", today.toString());
        body.put("memo", "비밀 메모");
        body.put("merchant", "가게");
        body.put("needsReview", needsReview);
        if (cardId != null) {
            body.put("paymentMethodId", cardId);
        }

        long accountId = 요청(userId).body(body).when().post(RECORDS).then().extract().jsonPath()
                .getLong("data.accountId");
        fixture.awaitEvents();

        return accountId;
    }

    private ExtractableResponse<Response> 공유(Long userId, long accountId, Long groupId) {
        return 요청(userId).body(Map.of("groupId", groupId)).when().put(shareUrl(accountId)).then().extract();
    }

    private ExtractableResponse<Response> 그룹_내역(Long userId, int year, int month) {
        return 요청(userId).queryParam("year", year).queryParam("month", month)
                .when().get(GROUPS + "/" + groupId + "/records").then().extract();
    }

    private String shareUrl(long accountId) {
        return RECORDS + "/" + accountId + "/share";
    }

    private String autoShareUrl(Long cardId) {
        return CARDS + "/" + cardId + "/auto-share";
    }

    private RequestSpecification 요청(Long userId) {
        return RestAssured.given()
                .header("Authorization", "Bearer " + AuthHelper.getAccessToken(userId))
                .contentType(ContentType.JSON);
    }
}

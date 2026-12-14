package com.moneyminder.domain.sharing.budget;

import static org.assertj.core.api.Assertions.assertThat;

import com.moneyminder.AuthHelper;
import com.moneyminder.ControllerTest;
import com.moneyminder.domain.account.auth.adapter.out.persistence.redis.repository.WithdrawnUserRedisRepository;
import com.moneyminder.domain.account.user.application.port.out.UserRepository;
import com.moneyminder.domain.account.user.domain.User;
import com.moneyminder.domain.ledger.category.domain.type.CategoryType;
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
import java.util.List;
import java.util.Map;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.http.HttpStatus;

class GroupBudgetControllerTest extends ControllerTest {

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

    @DisplayName("관리자가 예산을 정하면 멤버도 예산 화면에서 보고, 지우면 예산이 비어 보인다.")
    @Test
    void whenAdminSetsAndClears_thenMembersSeeIt() {
        ExtractableResponse<Response> set = 예산_정하기(jimin, Map.of("amount", 1_500_000));
        ExtractableResponse<Response> read = 예산_화면(minsu);
        int cleared = 요청(jimin).when().delete(budgetUrl()).then().extract().statusCode();
        ExtractableResponse<Response> afterClear = 예산_화면(minsu);

        assertThat(set.statusCode()).isEqualTo(HttpStatus.OK.value());
        assertThat(set.jsonPath().getLong("data.groupId")).isEqualTo(groupId);
        assertThat(set.jsonPath().getInt("data.year")).isEqualTo(thisMonth.getYear());
        assertThat(set.jsonPath().getInt("data.month")).isEqualTo(thisMonth.getMonthValue());
        assertThat(set.jsonPath().getLong("data.amount")).isEqualTo(1_500_000L);
        assertThat(read.jsonPath().getLong("data.budget.amount")).isEqualTo(1_500_000L);
        assertThat(read.jsonPath().getString("data.myRole")).isEqualTo("MEMBER");
        assertThat(cleared).isEqualTo(HttpStatus.OK.value());
        assertThat(afterClear.statusCode()).isEqualTo(HttpStatus.OK.value());
        assertThat(afterClear.jsonPath().getString("data.budget.amount")).isNull();
        assertThat(afterClear.jsonPath().getString("data.budget.remaining")).isNull();
        assertThat(afterClear.jsonPath().getString("data.budget.percentUsed")).isNull();
    }

    @DisplayName("멤버는 예산을 정하거나 지울 수 없고, 멤버가 아니면 없는 그룹으로 답한다.")
    @Test
    void whenNotAdminOrNotMember_thenRejected() {
        ExtractableResponse<Response> memberSet = 예산_정하기(minsu, Map.of("amount", 1_000));
        ExtractableResponse<Response> memberClear = 요청(minsu).when().delete(budgetUrl()).then().extract();
        List<ExtractableResponse<Response>> outsider = List.of(
                예산_정하기(stranger, Map.of("amount", 1_000)),
                요청(stranger).when().delete(budgetUrl()).then().extract(),
                예산_화면(stranger));

        for (ExtractableResponse<Response> response : List.of(memberSet, memberClear)) {
            assertThat(response.statusCode()).isEqualTo(HttpStatus.FORBIDDEN.value());
            assertThat(response.jsonPath().getString("message"))
                    .isEqualTo(ResultCode.SHARE_GROUP_ADMIN_ONLY.getMessage());
        }
        for (ExtractableResponse<Response> response : outsider) {
            assertThat(response.statusCode()).isEqualTo(HttpStatus.NOT_FOUND.value());
            assertThat(response.jsonPath().getString("message"))
                    .isEqualTo(ResultCode.SHARE_GROUP_NOT_FOUND.getMessage());
        }
        assertThat(예산_화면(jimin).jsonPath().getString("data.budget.amount")).isNull();
    }

    @DisplayName("예산이 1원 미만이거나 없거나, 달 형식이 틀리면 잘못된 요청이다.")
    @Test
    void whenInvalidInput_thenBadRequest() {
        Map<String, Object> noAmount = new HashMap<>();

        List<Integer> statuses = List.of(
                예산_정하기(jimin, Map.of("amount", 0)).statusCode(),
                예산_정하기(jimin, Map.of("amount", -1)).statusCode(),
                예산_정하기(jimin, noAmount).statusCode(),
                요청(jimin).body(Map.of("amount", 1)).when().put(GROUPS + "/" + groupId + "/budgets/2026-13")
                        .then().extract().statusCode(),
                요청(jimin).when().get(GROUPS + "/" + groupId + "/budgets/202612").then().extract().statusCode());

        assertThat(statuses).containsOnly(HttpStatus.BAD_REQUEST.value());
    }

    @DisplayName("예산 화면은 공유한 지출만 쓴 돈으로 치고 카테고리별 사용을 주며, 수입은 따로 보인다.")
    @Test
    void whenBudgetScreen_thenExpensesAndCategories() {
        예산_정하기(jimin, Map.of("amount", 1_500_000));
        공유(jimin, food, 600_000);
        공유(minsu, fixture.category(minsu, CategoryType.EXPENSE), 150_000);
        공유(jimin, salary, 30_000);

        ExtractableResponse<Response> response = 예산_화면(minsu);

        assertThat(response.jsonPath().getLong("data.budget.spent")).isEqualTo(750_000L);
        assertThat(response.jsonPath().getLong("data.budget.remaining")).isEqualTo(750_000L);
        assertThat(response.jsonPath().getInt("data.budget.percentUsed")).isEqualTo(50);
        assertThat(response.jsonPath().getInt("data.budget.daysLeft"))
                .isEqualTo(thisMonth.lengthOfMonth() - today.getDayOfMonth() + 1);
        assertThat(response.jsonPath().getInt("data.expenseCount")).isEqualTo(2);
        assertThat(response.jsonPath().getLong("data.sharedIncome")).isEqualTo(30_000L);
        assertThat(response.jsonPath().getList("data.categories.categoryCode")).containsExactly(food, "OTHERS");
        assertThat(response.jsonPath().getList("data.categories.categoryName")).containsExactly("식비", "그 외");
        assertThat(response.jsonPath().getList("data.categories.count")).containsExactly(1, 1);
        assertThat(response.jsonPath().getList("data.categories.percent")).containsExactly(80, 20);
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

    private ExtractableResponse<Response> 예산_정하기(Long userId, Map<String, Object> body) {
        return 요청(userId).body(body).when().put(budgetUrl()).then().extract();
    }

    private ExtractableResponse<Response> 예산_화면(Long userId) {
        return 요청(userId).when().get(budgetUrl()).then().extract();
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

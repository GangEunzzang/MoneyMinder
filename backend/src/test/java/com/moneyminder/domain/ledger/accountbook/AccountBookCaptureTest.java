package com.moneyminder.domain.ledger.accountbook;

import static org.assertj.core.api.Assertions.assertThat;

import com.moneyminder.AuthHelper;
import com.moneyminder.ControllerTest;
import io.restassured.RestAssured;
import io.restassured.http.ContentType;
import io.restassured.response.ExtractableResponse;
import io.restassured.response.Response;
import io.restassured.specification.RequestSpecification;
import java.util.ArrayList;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.concurrent.CountDownLatch;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import java.util.concurrent.Future;
import java.util.concurrent.TimeUnit;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.springframework.http.HttpStatus;

class AccountBookCaptureTest extends ControllerTest {

    private static final String PATH = "/api/v1/account-books";
    private static final Long USER_ID = 301L;
    private static final Long OTHER_ID = 302L;
    private static final String DATE = "2026-12-06";

    private String categoryCode;
    private String othersCategoryCode;

    @BeforeEach
    void setUpCategories() {
        categoryCode = 카테고리(USER_ID);
        othersCategoryCode = 카테고리(OTHER_ID);
    }

    @DisplayName("같은 캡처 키로 두 번 올리면 한 건만 남고 두 번째도 같은 행을 200 으로 받는다.")
    @Test
    void whenResendSameCaptureKey_thenSingleRow() {
        ExtractableResponse<Response> first = 기록(USER_ID, categoryCode, 캡처("k-1", "스타벅스", 5500));
        ExtractableResponse<Response> second = 기록(USER_ID, categoryCode, 캡처("k-1", "다른이름", 9999));

        assertThat(first.statusCode()).isEqualTo(HttpStatus.OK.value());
        assertThat(second.statusCode()).isEqualTo(HttpStatus.OK.value());
        assertThat(second.jsonPath().getLong("data.accountId")).isEqualTo(first.jsonPath().getLong("data.accountId"));
        assertThat(second.jsonPath().getInt("data.amount")).isEqualTo(5500);
        assertThat(목록(USER_ID, "").jsonPath().getList("data")).hasSize(1);
    }

    @DisplayName("캡처한 거래는 출처·결제 시각·확인 대기 여부를 그대로 돌려준다.")
    @Test
    void whenCapture_thenFieldsReturned() {
        Map<String, Object> body = 캡처("k-2", "스타벅스", 5500);
        body.put("needsReview", true);

        ExtractableResponse<Response> created = 기록(USER_ID, categoryCode, body);
        ExtractableResponse<Response> manual = 기록(USER_ID, categoryCode, 수기(3000));

        assertThat(created.jsonPath().getString("data.source")).isEqualTo("NOTIFICATION");
        assertThat(created.jsonPath().getString("data.occurredAt")).startsWith("2026-12-06T12:30");
        assertThat(created.jsonPath().getBoolean("data.needsReview")).isTrue();
        assertThat(manual.jsonPath().getString("data.source")).isEqualTo("MANUAL");
        assertThat(manual.jsonPath().getBoolean("data.needsReview")).isFalse();
        assertThat(manual.jsonPath().getString("data.occurredAt")).isNull();
    }

    @DisplayName("사용자가 다르면 같은 캡처 키라도 각자 한 건씩 생긴다.")
    @Test
    void whenTwoUsersSameKey_thenNoCollision() {
        long mine = 기록(USER_ID, categoryCode, 캡처("same", "스타벅스", 5500)).jsonPath().getLong("data.accountId");
        long others = 기록(OTHER_ID, othersCategoryCode, 캡처("same", "스타벅스", 5500)).jsonPath()
                .getLong("data.accountId");

        assertThat(mine).isNotEqualTo(others);
        assertThat(목록(USER_ID, "").jsonPath().getList("data")).hasSize(1);
        assertThat(목록(OTHER_ID, "").jsonPath().getList("data")).hasSize(1);
    }

    @DisplayName("지운 자동기록은 같은 키로 다시 올려도 되살아나지 않고 410 을 받는다.")
    @Test
    void whenResendAfterDelete_thenGone() {
        long accountId = 기록(USER_ID, categoryCode, 캡처("k-3", "스타벅스", 5500)).jsonPath()
                .getLong("data.accountId");
        요청(USER_ID).when().delete(PATH + "/" + accountId).then().statusCode(HttpStatus.OK.value());

        ExtractableResponse<Response> resend = 기록(USER_ID, categoryCode, 캡처("k-3", "스타벅스", 5500));

        assertThat(resend.statusCode()).isEqualTo(HttpStatus.GONE.value());
        assertThat(목록(USER_ID, "").jsonPath().getList("data")).isEmpty();
    }

    @DisplayName("알 수 없는 출처나 서버 전용 출처는 400 이다.")
    @Test
    void whenUnknownSource_thenBadRequest() {
        Map<String, Object> unknown = 캡처("k-4", "스타벅스", 5500);
        unknown.put("source", "TELEPATHY");
        Map<String, Object> recurring = 캡처("k-5", "스타벅스", 5500);
        recurring.put("source", "RECURRING");

        assertThat(기록(USER_ID, categoryCode, unknown).statusCode()).isEqualTo(HttpStatus.BAD_REQUEST.value());
        assertThat(기록(USER_ID, categoryCode, recurring).statusCode()).isEqualTo(HttpStatus.BAD_REQUEST.value());
        assertThat(목록(USER_ID, "").jsonPath().getList("data")).isEmpty();
    }

    @DisplayName("확인 대기 거래만 걸러 볼 수 있고, 확인 처리하면 목록에서 빠진다. 수정은 확인 상태를 바꾸지 않는다.")
    @Test
    void whenMarkReviewed_thenLeavesReviewList() {
        Map<String, Object> body = 캡처("k-6", "스타벅스", 5500);
        body.put("needsReview", true);
        long reviewId = 기록(USER_ID, categoryCode, body).jsonPath().getLong("data.accountId");
        기록(USER_ID, categoryCode, 캡처("k-7", "이마트", 30000));

        List<Integer> waiting = 목록(USER_ID, "?needsReview=true").jsonPath().getList("data.accountId");
        Map<String, Object> update = new HashMap<>(수기(6000));
        update.put("memo", "고침");
        update.put("categoryCode", categoryCode);
        boolean afterUpdate = 요청(USER_ID).body(update).when().put(PATH + "/" + reviewId)
                .then().statusCode(HttpStatus.OK.value()).extract().jsonPath().getBoolean("data.needsReview");
        int othersStatus = 요청(OTHER_ID).when().put(PATH + "/" + reviewId + "/reviewed").then().extract().statusCode();
        boolean afterReview = 요청(USER_ID).when().put(PATH + "/" + reviewId + "/reviewed")
                .then().statusCode(HttpStatus.OK.value()).extract().jsonPath().getBoolean("data.needsReview");

        assertThat(waiting).containsExactly((int) reviewId);
        assertThat(afterUpdate).isTrue();
        assertThat(othersStatus).isEqualTo(HttpStatus.FORBIDDEN.value());
        assertThat(afterReview).isFalse();
        assertThat(목록(USER_ID, "?needsReview=true").jsonPath().getList("data")).isEmpty();
        assertThat(목록(USER_ID, "?needsReview=false").jsonPath().getList("data")).hasSize(2);
    }

    @DisplayName("취소는 캡처 키로 한 건을 지우고 지운 행을 돌려준다. 다시 취소하면 404 다.")
    @Test
    void whenCancelByKey_thenDeleted() {
        long accountId = 기록(USER_ID, categoryCode, 캡처("k-8", "스타벅스", 5500)).jsonPath()
                .getLong("data.accountId");

        ExtractableResponse<Response> cancelled = 취소(USER_ID, Map.of("captureKey", "k-8"));
        int again = 취소(USER_ID, Map.of("captureKey", "k-8")).statusCode();

        assertThat(cancelled.statusCode()).isEqualTo(HttpStatus.OK.value());
        assertThat(cancelled.jsonPath().getLong("data.accountId")).isEqualTo(accountId);
        assertThat(again).isEqualTo(HttpStatus.NOT_FOUND.value());
        assertThat(목록(USER_ID, "").jsonPath().getList("data")).isEmpty();
    }

    @DisplayName("손으로 적은 기록도 키로 한 건만 남고, 응답에 키가 나오고, 키로 지울 수 있다.")
    @Test
    void whenManualWithKey_thenSingleRowAndDeletableByKey() {
        Map<String, Object> body = 수기(3000);
        body.put("captureKey", "m-1");

        ExtractableResponse<Response> first = 기록(USER_ID, categoryCode, body);
        ExtractableResponse<Response> second = 기록(USER_ID, categoryCode, body);
        int removed = 취소(USER_ID, Map.of("captureKey", "m-1")).statusCode();
        int resend = 기록(USER_ID, categoryCode, body).statusCode();

        assertThat(second.jsonPath().getLong("data.accountId")).isEqualTo(first.jsonPath().getLong("data.accountId"));
        assertThat(first.jsonPath().getString("data.source")).isEqualTo("MANUAL");
        assertThat(first.jsonPath().getString("data.captureKey")).isEqualTo("m-1");
        assertThat(removed).isEqualTo(HttpStatus.OK.value());
        assertThat(resend).isEqualTo(HttpStatus.GONE.value());
        assertThat(목록(USER_ID, "").jsonPath().getList("data")).isEmpty();
    }

    @DisplayName("키를 모르면 금액·날짜·가맹점으로 찾는다. 하나면 지우고, 없으면 404, 여럿이면 409 로 남겨 둔다.")
    @Test
    void whenCancelByFields_thenOneNoneOrSeveral() {
        기록(USER_ID, categoryCode, 캡처("k-9", "스타벅스", 5500));
        기록(USER_ID, categoryCode, 캡처("k-10", "이마트", 30000));
        기록(USER_ID, categoryCode, 캡처("k-11", "이마트", 30000));
        기록(USER_ID, categoryCode, 수기(7000));

        int one = 취소(USER_ID, Map.of("merchant", "스타벅스", "amount", 5500, "transactionDate", DATE)).statusCode();
        int none = 취소(USER_ID, Map.of("merchant", "스타벅스", "amount", 5500, "transactionDate", DATE)).statusCode();
        int several = 취소(USER_ID, Map.of("amount", 30000, "transactionDate", DATE)).statusCode();
        int manualOnly = 취소(USER_ID, Map.of("amount", 7000, "transactionDate", DATE)).statusCode();
        int missingFields = 취소(USER_ID, Map.of("merchant", "이마트")).statusCode();

        assertThat(one).isEqualTo(HttpStatus.OK.value());
        assertThat(none).isEqualTo(HttpStatus.NOT_FOUND.value());
        assertThat(several).isEqualTo(HttpStatus.CONFLICT.value());
        assertThat(manualOnly).isEqualTo(HttpStatus.NOT_FOUND.value());
        assertThat(missingFields).isEqualTo(HttpStatus.BAD_REQUEST.value());
        assertThat(목록(USER_ID, "").jsonPath().getList("data")).hasSize(3);
    }

    @DisplayName("남의 캡처 거래는 키를 알아도, 조건이 같아도 취소하지 못한다.")
    @Test
    void whenCancelOthers_thenNotFoundAndUnchanged() {
        기록(USER_ID, categoryCode, 캡처("k-12", "스타벅스", 5500));

        int byKey = 취소(OTHER_ID, Map.of("captureKey", "k-12")).statusCode();
        int byFields = 취소(OTHER_ID, Map.of("merchant", "스타벅스", "amount", 5500, "transactionDate", DATE))
                .statusCode();

        assertThat(byKey).isEqualTo(HttpStatus.NOT_FOUND.value());
        assertThat(byFields).isEqualTo(HttpStatus.NOT_FOUND.value());
        assertThat(목록(USER_ID, "").jsonPath().getList("data")).hasSize(1);
    }

    @DisplayName("같은 키가 동시에 들어와도 행은 하나고, 500 은 나오지 않는다.")
    @Test
    void whenSameKeyConcurrently_thenSingleRowAndNoServerError() throws Exception {
        int callers = 8;
        ExecutorService pool = Executors.newFixedThreadPool(callers);
        CountDownLatch ready = new CountDownLatch(callers);
        CountDownLatch start = new CountDownLatch(1);
        List<Integer> statuses = new ArrayList<>();

        try {
            List<Future<Integer>> results = new ArrayList<>();
            for (int i = 0; i < callers; i++) {
                RequestSpecification request = 요청(USER_ID);
                results.add(pool.submit(() -> {
                    ready.countDown();
                    start.await();

                    return 기록(request, categoryCode, 캡처("race-key", "동시가게", 7000)).statusCode();
                }));
            }

            assertThat(ready.await(10, TimeUnit.SECONDS)).isTrue();
            start.countDown();

            for (Future<Integer> result : results) {
                statuses.add(result.get(30, TimeUnit.SECONDS));
            }
        } finally {
            pool.shutdownNow();
            assertThat(pool.awaitTermination(10, TimeUnit.SECONDS)).isTrue();
        }

        assertThat(statuses).hasSize(callers).contains(200).isSubsetOf(200, 409);
        assertThat(목록(USER_ID, "").jsonPath().getList("data.findAll { it.merchant == '동시가게' }")).hasSize(1);
    }

    private Map<String, Object> 캡처(String captureKey, String merchant, int amount) {
        Map<String, Object> body = new HashMap<>(수기(amount));
        body.put("merchant", merchant);
        body.put("source", "NOTIFICATION");
        body.put("captureKey", captureKey);
        body.put("occurredAt", DATE + "T12:30:00");
        return body;
    }

    private Map<String, Object> 수기(int amount) {
        Map<String, Object> body = new HashMap<>();
        body.put("amount", amount);
        body.put("transactionDate", DATE);
        body.put("memo", "메모");
        return body;
    }

    private ExtractableResponse<Response> 기록(Long userId, String category, Map<String, Object> body) {
        return 기록(요청(userId), category, body);
    }

    private ExtractableResponse<Response> 기록(RequestSpecification request, String category,
            Map<String, Object> body) {
        Map<String, Object> withCategory = new HashMap<>(body);
        withCategory.put("categoryCode", category);
        return request.body(withCategory).when().post(PATH).then().extract();
    }

    private ExtractableResponse<Response> 취소(Long userId, Map<String, Object> body) {
        return 요청(userId).body(body).when().post(PATH + "/captures/cancel").then().extract();
    }

    private ExtractableResponse<Response> 목록(Long userId, String query) {
        return 요청(userId).when().get(PATH + query).then().extract();
    }

    private String 카테고리(Long userId) {
        return 요청(userId)
                .body(Map.of("categoryName", "식비", "categoryType", "EXPENSE", "description", "설명"))
                .when().post("/api/v1/categories")
                .then().statusCode(HttpStatus.OK.value())
                .extract().jsonPath().getString("data.categoryCode");
    }

    private RequestSpecification 요청(Long userId) {
        return RestAssured.given()
                .header("Authorization", "Bearer " + AuthHelper.getAccessToken(userId))
                .contentType(ContentType.JSON);
    }
}

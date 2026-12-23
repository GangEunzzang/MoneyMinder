package com.moneyminder.domain.ledger;

import static org.assertj.core.api.Assertions.assertThat;

import com.moneyminder.AuthHelper;
import com.moneyminder.ControllerTest;
import com.moneyminder.global.config.ClockConfig;
import io.restassured.RestAssured;
import io.restassured.http.ContentType;
import io.restassured.path.json.JsonPath;
import io.restassured.specification.RequestSpecification;
import java.time.YearMonth;
import java.util.HashMap;
import java.util.Map;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.springframework.http.HttpStatus;

class ChangedFieldsPatchTest extends ControllerTest {

    private static final String RECURRINGS = "/api/v1/recurrings";
    private static final String METHODS = "/api/v1/payment-methods";
    private static final Long USER_ID = 411L;
    private static final Long OTHER_ID = 412L;

    private String categoryCode;

    @BeforeEach
    void setUpCategory() {
        categoryCode = 만들기("/api/v1/categories", Map.of("categoryName", "구독", "categoryType", "EXPENSE",
                "description", "설명"))
                .getString("categoryCode");
    }

    @DisplayName("고정지출은 보낸 칸만 바뀌고, 결제수단은 0 을 보내야 끊긴다.")
    @Test
    void whenPatchRecurring_thenOnlySentFieldsChange() {
        long method = 만들기(METHODS, 결제수단()).getLong("paymentMethodId");
        Map<String, Object> body = 고정지출();
        body.put("paymentMethodId", method);
        String path = RECURRINGS + "/" + 만들기(RECURRINGS, body).getLong("recurringId");

        JsonPath amountChanged = 고치기(path, Map.of("amount", 20_000));
        JsonPath switched = 고치기(path, Map.of("autoRecord", false));
        JsonPath unlinked = 고치기(path, Map.of("paymentMethodId", 0));

        assertThat(amountChanged.getString("name")).isEqualTo("넷플릭스");
        assertThat(switched.getInt("amount")).isEqualTo(20_000);
        assertThat(switched.getLong("paymentMethodId")).isEqualTo(method);
        assertThat(unlinked.getString("paymentMethodId")).isNull();
        assertThat(unlinked.getBoolean("autoRecord")).isFalse();
    }

    @DisplayName("이미 적은 달을 알리면 그 달은 자동으로 기록하지 않는다.")
    @Test
    void whenRecordedMonthSent_thenNotRecordedAgain() {
        YearMonth thisMonth = YearMonth.now(ClockConfig.SERVICE_ZONE);
        Map<String, Object> body = 고정지출();
        body.put("lastRecordedMonth", thisMonth.toString());
        JsonPath created = 만들기(RECURRINGS, body);

        int recorded = 요청(USER_ID).body(Map.of("includeMissed", true)).when().post(RECURRINGS + "/auto-record")
                .then().statusCode(HttpStatus.OK.value()).extract().jsonPath().getList("data").size();
        int withoutBody = 요청(USER_ID).when().post(RECURRINGS + "/auto-record")
                .then().statusCode(HttpStatus.OK.value()).extract().jsonPath().getList("data").size();

        assertThat(created.getString("lastRecordedMonth")).isEqualTo(thisMonth.toString());
        assertThat(created.getString("recordFrom")).isEqualTo(thisMonth.toString());
        assertThat(recorded).isZero();
        assertThat(withoutBody).isZero();
    }

    @DisplayName("기기가 회차 열쇠를 달아 먼저 올린 고정지출은 서버가 다시 적지 않는다.")
    @Test
    void whenDeviceRecordedOccurrence_thenServerSkips() {
        YearMonth thisMonth = YearMonth.now(ClockConfig.SERVICE_ZONE);
        long id = 만들기(RECURRINGS, 고정지출()).getLong("recurringId");
        String key = "r1." + id + "." + thisMonth;

        JsonPath uploaded = 만들기("/api/v1/account-books", Map.of("amount", 17_000, "categoryCode", categoryCode,
                "transactionDate", thisMonth.atDay(1).toString(), "merchant", "넷플릭스", "source", "RECURRING",
                "captureKey", key));
        요청(USER_ID).body(Map.of("includeMissed", true)).when().post(RECURRINGS + "/auto-record")
                .then().statusCode(HttpStatus.OK.value());

        assertThat(uploaded.getBoolean("autoRecorded")).isTrue();
        assertThat(요청(USER_ID).when().get("/api/v1/account-books").then().extract().jsonPath()
                .getList("data.captureKey")).containsExactly(key);
    }

    @DisplayName("결제수단은 보낸 칸만 바뀌고, 결제일은 0 · 결제 알림 이름은 빈 문자열을 보내야 끊긴다.")
    @Test
    void whenPatchMethod_thenOnlySentFieldsChange() {
        String path = METHODS + "/" + 만들기(METHODS, 결제수단()).getLong("paymentMethodId");

        JsonPath renamed = 고치기(path, Map.of("name", "새이름"));
        JsonPath cleared = 고치기(path, Map.of("billingDay", 0, "captureAlias", ""));

        assertThat(renamed.getInt("billingDay")).isEqualTo(25);
        assertThat(renamed.getString("captureAlias")).isEqualTo("신한카드 1234");
        assertThat(cleared.getString("name")).isEqualTo("새이름");
        assertThat(cleared.getString("billingDay")).isNull();
        assertThat(cleared.getString("captureAlias")).isNull();
    }

    @DisplayName("카드를 다른 종류로만 바꿔 보내도 받고 결제일을 비운다.")
    @Test
    void whenKindChangedAlone_thenBillingDayCleared() {
        String path = METHODS + "/" + 만들기(METHODS, 결제수단()).getLong("paymentMethodId");

        assertThat(고치기(path, Map.of("kind", "CASH")).getString("billingDay")).isNull();
    }

    @DisplayName("남의 것은 고치지 못하고 빈 이름은 받지 않는다.")
    @Test
    void whenOthersOrBlank_thenRejected() {
        String method = METHODS + "/" + 만들기(METHODS, 결제수단()).getLong("paymentMethodId");
        String recurring = RECURRINGS + "/" + 만들기(RECURRINGS, 고정지출()).getLong("recurringId");

        for (String path : new String[] {method, recurring}) {
            요청(OTHER_ID).body(Map.of("name", "남의것")).when().patch(path)
                    .then().statusCode(HttpStatus.FORBIDDEN.value());
            요청(USER_ID).body(Map.of("name", " ")).when().patch(path)
                    .then().statusCode(HttpStatus.BAD_REQUEST.value());
        }
    }

    private Map<String, Object> 고정지출() {
        return new HashMap<>(Map.of("name", "넷플릭스", "amount", 17_000, "cycleDay", 1, "categoryCode", categoryCode,
                "autoRecord", true, "remindBeforeDays", 3));
    }

    private Map<String, Object> 결제수단() {
        return Map.of("name", "신한", "kind", "CARD", "billingDay", 25, "captureAlias", "신한카드 1234");
    }

    private JsonPath 만들기(String path, Map<String, Object> body) {
        return 요청(USER_ID).body(body).when().post(path)
                .then().statusCode(HttpStatus.OK.value()).extract().jsonPath().setRootPath("data");
    }

    private JsonPath 고치기(String path, Map<String, Object> body) {
        return 요청(USER_ID).body(body).when().patch(path)
                .then().statusCode(HttpStatus.OK.value()).extract().jsonPath().setRootPath("data");
    }

    private RequestSpecification 요청(Long userId) {
        return RestAssured.given()
                .header("Authorization", "Bearer " + AuthHelper.getAccessToken(userId))
                .contentType(ContentType.JSON);
    }
}

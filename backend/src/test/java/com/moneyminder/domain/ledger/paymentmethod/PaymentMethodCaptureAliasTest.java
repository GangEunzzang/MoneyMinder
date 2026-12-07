package com.moneyminder.domain.ledger.paymentmethod;

import static org.assertj.core.api.Assertions.assertThat;

import com.moneyminder.AuthHelper;
import com.moneyminder.ControllerTest;
import io.restassured.RestAssured;
import io.restassured.http.ContentType;
import io.restassured.response.ExtractableResponse;
import io.restassured.response.Response;
import io.restassured.specification.RequestSpecification;
import java.util.HashMap;
import java.util.Map;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.springframework.http.HttpStatus;

class PaymentMethodCaptureAliasTest extends ControllerTest {

    private static final String PATH = "/api/v1/payment-methods";
    private static final Long USER_ID = 401L;
    private static final Long OTHER_ID = 402L;
    private static final String ALIAS = "신한카드 1234";

    @DisplayName("결제수단에 카드 표시를 붙이면 조회에 그대로 나온다.")
    @Test
    void whenCreateWithAlias_thenReturned() {
        long id = 등록(USER_ID, "신한", ALIAS).jsonPath().getLong("data.paymentMethodId");

        assertThat(요청(USER_ID).when().get(PATH + "/" + id).then().extract().jsonPath()
                .getString("data.captureAlias")).isEqualTo(ALIAS);
        assertThat(요청(USER_ID).when().get(PATH).then().extract().jsonPath().getList("data.captureAlias"))
                .containsExactly(ALIAS);
    }

    @DisplayName("한 사용자 안에서 같은 카드 표시는 한 결제수단에만 붙는다. 다른 사용자는 같은 표시를 쓸 수 있다.")
    @Test
    void whenDuplicateAlias_thenConflictWithinUserOnly() {
        등록(USER_ID, "신한", ALIAS);
        long second = 등록(USER_ID, "국민", null).jsonPath().getLong("data.paymentMethodId");

        int createDuplicate = 등록(USER_ID, "또신한", ALIAS).statusCode();
        int updateDuplicate = 수정(USER_ID, second, "국민", ALIAS).statusCode();
        int othersSameAlias = 등록(OTHER_ID, "신한", ALIAS).statusCode();

        assertThat(createDuplicate).isEqualTo(HttpStatus.CONFLICT.value());
        assertThat(updateDuplicate).isEqualTo(HttpStatus.CONFLICT.value());
        assertThat(othersSameAlias).isEqualTo(HttpStatus.OK.value());
        assertThat(요청(USER_ID).when().get(PATH).then().extract().jsonPath().getList("data")).hasSize(2);
    }

    @DisplayName("수정에 표시를 안 보내면 그대로 남고, 빈 문자열을 보내면 끊긴다. 끊긴 표시는 다른 수단에 붙일 수 있다.")
    @Test
    void whenUpdateAlias_thenKeptClearedAndReusable() {
        long first = 등록(USER_ID, "신한", ALIAS).jsonPath().getLong("data.paymentMethodId");
        long second = 등록(USER_ID, "국민", null).jsonPath().getLong("data.paymentMethodId");

        String kept = 수정(USER_ID, first, "신한 새이름", null).jsonPath().getString("data.captureAlias");
        String same = 수정(USER_ID, first, "신한 새이름", ALIAS).jsonPath().getString("data.captureAlias");
        String cleared = 수정(USER_ID, first, "신한 새이름", "").jsonPath().getString("data.captureAlias");
        String moved = 수정(USER_ID, second, "국민", ALIAS).jsonPath().getString("data.captureAlias");

        assertThat(kept).isEqualTo(ALIAS);
        assertThat(same).isEqualTo(ALIAS);
        assertThat(cleared).isNull();
        assertThat(moved).isEqualTo(ALIAS);
    }

    @DisplayName("결제수단을 지우면 그 카드 표시를 새 결제수단에 다시 붙일 수 있다.")
    @Test
    void whenDeleted_thenAliasFree() {
        long first = 등록(USER_ID, "신한", ALIAS).jsonPath().getLong("data.paymentMethodId");
        요청(USER_ID).when().delete(PATH + "/" + first).then().statusCode(HttpStatus.OK.value());

        assertThat(등록(USER_ID, "새신한", ALIAS).statusCode()).isEqualTo(HttpStatus.OK.value());
    }

    @DisplayName("남의 결제수단에는 카드 표시를 붙이지 못하고, 50자를 넘는 표시는 400 이다.")
    @Test
    void whenOthersOrTooLong_thenRejected() {
        long mine = 등록(USER_ID, "신한", null).jsonPath().getLong("data.paymentMethodId");

        int others = 수정(OTHER_ID, mine, "신한", ALIAS).statusCode();
        int tooLong = 수정(USER_ID, mine, "신한", "가".repeat(51)).statusCode();

        assertThat(others).isEqualTo(HttpStatus.FORBIDDEN.value());
        assertThat(tooLong).isEqualTo(HttpStatus.BAD_REQUEST.value());
        assertThat(요청(USER_ID).when().get(PATH + "/" + mine).then().extract().jsonPath()
                .getString("data.captureAlias")).isNull();
    }

    private ExtractableResponse<Response> 등록(Long userId, String name, String alias) {
        return 요청(userId).body(본문(name, alias)).when().post(PATH).then().extract();
    }

    private ExtractableResponse<Response> 수정(Long userId, long id, String name, String alias) {
        return 요청(userId).body(본문(name, alias)).when().put(PATH + "/" + id).then().extract();
    }

    private Map<String, Object> 본문(String name, String alias) {
        Map<String, Object> body = new HashMap<>();
        body.put("name", name);
        body.put("kind", "CARD");
        if (alias != null) {
            body.put("captureAlias", alias);
        }
        return body;
    }

    private RequestSpecification 요청(Long userId) {
        return RestAssured.given()
                .header("Authorization", "Bearer " + AuthHelper.getAccessToken(userId))
                .contentType(ContentType.JSON);
    }
}

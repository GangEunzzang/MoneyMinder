package com.moneyminder.domain.ledger;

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
import java.util.stream.Stream;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.Arguments;
import org.junit.jupiter.params.provider.MethodSource;
import org.springframework.http.HttpStatus;

class ClientKeyTest extends ControllerTest {

    private static final Long USER_ID = 501L;
    private static final Long OTHER_ID = 502L;

    static Stream<Arguments> 자원() {
        return Stream.of(
                Arguments.of("/api/v1/categories", "categoryId",
                        Map.of("categoryName", "취미", "categoryType", "EXPENSE", "description", "설명")),
                Arguments.of("/api/v1/payment-methods", "paymentMethodId", Map.of("name", "신한카드", "kind", "CARD")),
                Arguments.of("/api/v1/assets", "assetId",
                        Map.of("name", "비상금", "amount", 1000, "asOf", "2026-12-01", "kind", "BANK")));
    }

    @DisplayName("같은 키로 두 번 올리면 같은 행이고, 다른 사람이나 키가 없는 요청은 따로 생긴다.")
    @ParameterizedTest
    @MethodSource("자원")
    void whenResendSameKey_thenSameRow(String path, String idName, Map<String, Object> body) {
        long first = 번호(생성(USER_ID, path, body, "k-1"), idName);

        assertThat(번호(생성(USER_ID, path, body, "k-1"), idName)).isEqualTo(first);
        assertThat(번호(생성(OTHER_ID, path, body, "k-1"), idName)).isNotEqualTo(first);
        assertThat(번호(생성(USER_ID, path, body, null), idName))
                .isNotEqualTo(번호(생성(USER_ID, path, body, null), idName));
    }

    @DisplayName("고친 뒤에도 키가 남아 있고, 지운 뒤 같은 키로 올리면 되살리지 않고 410 이다.")
    @ParameterizedTest
    @MethodSource("자원")
    void whenResendAfterUpdateOrDelete_thenKeyKept(String path, String idName, Map<String, Object> body) {
        long id = 번호(생성(USER_ID, path, body, "k-2"), idName);
        요청(USER_ID).body(body).when().put(path + "/" + id).then().statusCode(HttpStatus.OK.value());

        assertThat(번호(생성(USER_ID, path, body, "k-2"), idName)).isEqualTo(id);

        요청(USER_ID).when().delete(path + "/" + id).then().statusCode(HttpStatus.OK.value());

        assertThat(생성(USER_ID, path, body, "k-2").statusCode()).isEqualTo(HttpStatus.GONE.value());
    }

    private ExtractableResponse<Response> 생성(Long userId, String path, Map<String, Object> body, String clientKey) {
        Map<String, Object> withKey = new HashMap<>(body);
        withKey.put("clientKey", clientKey);

        return 요청(userId).body(withKey).when().post(path).then().extract();
    }

    private long 번호(ExtractableResponse<Response> response, String idName) {
        assertThat(response.statusCode()).isEqualTo(HttpStatus.OK.value());

        return response.jsonPath().getLong("data." + idName);
    }

    private RequestSpecification 요청(Long userId) {
        return RestAssured.given()
                .header("Authorization", "Bearer " + AuthHelper.getAccessToken(userId))
                .contentType(ContentType.JSON);
    }
}

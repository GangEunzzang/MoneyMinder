package com.moneyminder.global.exception;

import static org.assertj.core.api.Assertions.assertThat;

import com.moneyminder.AuthHelper;
import com.moneyminder.ControllerTest;
import io.restassured.RestAssured;
import io.restassured.http.ContentType;
import io.restassured.response.ExtractableResponse;
import io.restassured.response.Response;
import java.util.Map;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.springframework.http.HttpStatus;

class UnmappedRequestControllerTest extends ControllerTest {

    private static final String UNKNOWN = "/api/v1/definitely-not-here";

    @DisplayName("로그인한 사용자가 없는 주소를 부르면 404 다.")
    @Test
    void whenUnknownPath_thenNotFound() {
        ExtractableResponse<Response> response = RestAssured.given()
                .header("Authorization", "Bearer " + AuthHelper.getAccessToken())
                .when().get(UNKNOWN).then().extract();

        assertThat(response.statusCode()).isEqualTo(HttpStatus.NOT_FOUND.value());
        assertThat(response.jsonPath().getInt("code")).isEqualTo(ResultCode.NOT_FOUND.getCode());
        assertThat(response.jsonPath().getString("message")).isEqualTo(ResultCode.NOT_FOUND.getMessage());
    }

    @DisplayName("있는 주소를 지원하지 않는 방식으로 부르면 405 와 허용 방식을 준다.")
    @Test
    void whenWrongMethod_thenMethodNotAllowed() {
        ExtractableResponse<Response> response = RestAssured.given()
                .header("Authorization", "Bearer " + AuthHelper.getAccessToken())
                .when().delete("/api/v1/assets").then().extract();

        assertThat(response.statusCode()).isEqualTo(HttpStatus.METHOD_NOT_ALLOWED.value());
        assertThat(response.jsonPath().getInt("code")).isEqualTo(ResultCode.METHOD_NOT_ALLOWED.getCode());
        assertThat(response.jsonPath().getString("message")).isEqualTo(ResultCode.METHOD_NOT_ALLOWED.getMessage());
        assertThat(response.header("Allow")).contains("GET", "POST");
    }

    @DisplayName("토큰 없이 없는 주소를 부르면 주소가 있는지 알리지 않고 401 이다.")
    @Test
    void whenUnknownPathWithoutToken_thenUnauthorized() {
        ExtractableResponse<Response> response = RestAssured.given()
                .when().get(UNKNOWN).then().extract();

        assertThat(response.statusCode()).isEqualTo(HttpStatus.UNAUTHORIZED.value());
        assertThat(response.jsonPath().getInt("code")).isEqualTo(ResultCode.JWT_NOT_FOUND.getCode());
    }

    @DisplayName("담을 수 없게 긴 값은 겹친 요청(409)이 아니라 잘못된 값(400)이다.")
    @Test
    void whenValueTooLong_thenBadRequest() {
        ExtractableResponse<Response> response = RestAssured.given()
                .header("Authorization", "Bearer " + AuthHelper.getAccessToken())
                .contentType(ContentType.JSON)
                .body(Map.of("name", "가".repeat(256), "kind", "CARD"))
                .when().post("/api/v1/payment-methods").then().extract();

        assertThat(response.statusCode()).isEqualTo(HttpStatus.BAD_REQUEST.value());
        assertThat(response.jsonPath().getInt("code")).isEqualTo(ResultCode.INVALID_INPUT_VALUE.getCode());
    }

    @DisplayName("JSON 이 아닌 본문은 415 다.")
    @Test
    void whenBodyIsNotJson_thenUnsupportedMediaType() {
        ExtractableResponse<Response> response = RestAssured.given()
                .header("Authorization", "Bearer " + AuthHelper.getAccessToken())
                .contentType(ContentType.TEXT)
                .body("hello")
                .when().post("/api/v1/payment-methods").then().extract();

        assertThat(response.statusCode()).isEqualTo(HttpStatus.UNSUPPORTED_MEDIA_TYPE.value());
    }
}

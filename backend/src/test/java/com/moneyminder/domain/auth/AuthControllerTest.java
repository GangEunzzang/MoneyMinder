package com.moneyminder.domain.auth;

import static org.assertj.core.api.Assertions.assertThat;

import com.moneyminder.ControllerTest;
import io.restassured.RestAssured;
import io.restassured.http.ContentType;
import io.restassured.response.ExtractableResponse;
import io.restassured.response.Response;
import java.util.Map;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.springframework.http.HttpStatus;

class AuthControllerTest extends ControllerTest {

    private static final String EMAIL = "auth-flow@moneyminder.com";
    private static final String PASSWORD = "비밀번호1234";

    @DisplayName("가입한 계정으로 로그인해 받은 토큰으로 보호된 API 를 부를 수 있다.")
    @Test
    void whenSignupAndLogin_thenTokenOpensProtectedApi() {
        assertThat(가입().statusCode()).isEqualTo(HttpStatus.OK.value());

        ExtractableResponse<Response> login = 로그인(PASSWORD);
        String accessToken = login.jsonPath().getString("data.accessToken");

        assertThat(login.statusCode()).isEqualTo(HttpStatus.OK.value());
        assertThat(accessToken).isNotBlank();
        assertThat(login.jsonPath().getString("data.refreshToken")).isNotBlank();

        int withToken = RestAssured.given().header("Authorization", "Bearer " + accessToken)
                .when().get("/api/v1/payment-methods")
                .then().extract().statusCode();
        int withoutToken = RestAssured.given()
                .when().get("/api/v1/payment-methods")
                .then().extract().statusCode();

        assertThat(withToken).isEqualTo(HttpStatus.OK.value());
        assertThat(withoutToken).isEqualTo(HttpStatus.UNAUTHORIZED.value());
    }

    @DisplayName("비밀번호가 틀리면 토큰을 주지 않는다.")
    @Test
    void whenWrongPassword_thenNoToken() {
        가입();

        ExtractableResponse<Response> login = 로그인("틀린비밀번호");

        assertThat(login.statusCode()).isNotEqualTo(HttpStatus.OK.value());
        assertThat(login.jsonPath().getString("data.accessToken")).isNull();
    }

    @DisplayName("로그인으로 받은 리프레시 토큰으로 재발급받는다.")
    @Test
    void whenReissueWithIssuedRefreshToken_thenNewToken() {
        가입();
        String refreshToken = 로그인(PASSWORD).jsonPath().getString("data.refreshToken");

        ExtractableResponse<Response> reissue = RestAssured.given().queryParam("refreshToken", refreshToken)
                .when().post("/api/v1/auth/reissue")
                .then().extract();

        assertThat(reissue.statusCode()).isEqualTo(HttpStatus.OK.value());
        assertThat(reissue.jsonPath().getString("data.refreshToken")).isNotBlank().isNotEqualTo(refreshToken);
    }

    private ExtractableResponse<Response> 가입() {
        return RestAssured.given().contentType(ContentType.JSON)
                .body(Map.of("email", EMAIL, "password", PASSWORD, "name", "테스터"))
                .when().post("/api/v1/users/signup")
                .then().extract();
    }

    private ExtractableResponse<Response> 로그인(String password) {
        return RestAssured.given().contentType(ContentType.JSON)
                .body(Map.of("email", EMAIL, "password", password))
                .when().post("/api/v1/users/login")
                .then().extract();
    }
}

package com.moneyminder.domain.account.auth;

import static org.assertj.core.api.Assertions.assertThat;
import static org.hamcrest.Matchers.equalTo;
import static org.hamcrest.Matchers.startsWith;

import com.moneyminder.ControllerTest;
import com.moneyminder.global.exception.ResultCode;
import io.restassured.RestAssured;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.actuate.mail.MailHealthIndicator;
import org.springframework.context.ApplicationContext;

class OAuth2LoginFlowTest extends ControllerTest {

    @Autowired
    private ApplicationContext context;

    @DisplayName("앱 스킴으로 돌아오겠다고 하면 제공자 로그인 화면으로 보낸다.")
    @Test
    void whenAppRedirect_thenGoesToProvider() {
        RestAssured.given().redirects().follow(false)
                .queryParam("frontend_redirect_uri", "moneyminder://oauth")
                .when().get("/oauth2/authorization/google")
                .then().statusCode(302)
                .header("Location", startsWith("https://accounts.google.com/"));
    }

    @DisplayName("허용되지 않은 주소로 돌아오겠다고 하면 제공자에게 보내지 않고 400 을 준다.")
    @Test
    void whenRedirectNotAllowed_thenBadRequest() {
        RestAssured.given().redirects().follow(false)
                .queryParam("frontend_redirect_uri", "evilapp://oauth")
                .when().get("/oauth2/authorization/google")
                .then().statusCode(400)
                .body("message", equalTo(ResultCode.OAUTH2_REDIRECT_NOT_ALLOWED.getMessage()));
    }

    @DisplayName("돌아올 주소 없이 시작하면 400 을 준다.")
    @Test
    void whenNoRedirect_thenBadRequest() {
        RestAssured.given().redirects().follow(false)
                .when().get("/oauth2/authorization/google")
                .then().statusCode(400);
    }

    @DisplayName("시작한 적 없는 로그인 응답이 오면 401 과 오류 본문을 준다.")
    @Test
    void whenCallbackWithoutRequest_thenUnauthorizedBody() {
        RestAssured.given().redirects().follow(false)
                .queryParam("code", "x").queryParam("state", "y")
                .when().get("/login/oauth2/code/google")
                .then().statusCode(401)
                .body("message", equalTo(ResultCode.OAUTH2_LOGIN_FAILED.getMessage()));
    }

    @DisplayName("health 는 메일 서버를 보지 않고 UP 을 준다.")
    @Test
    void healthIgnoresMail() {
        RestAssured.given()
                .when().get("/actuator/health")
                .then().statusCode(200)
                .body("status", equalTo("UP"));

        assertThat(context.getBeansOfType(MailHealthIndicator.class)).isEmpty();
    }
}

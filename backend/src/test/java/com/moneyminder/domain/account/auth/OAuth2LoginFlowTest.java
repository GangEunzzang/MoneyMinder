package com.moneyminder.domain.account.auth;

import static org.assertj.core.api.Assertions.assertThat;
import static org.hamcrest.Matchers.equalTo;

import com.moneyminder.ControllerTest;
import com.moneyminder.global.exception.ResultCode;
import io.restassured.RestAssured;
import io.restassured.response.ExtractableResponse;
import io.restassured.response.Response;
import java.net.URLDecoder;
import java.nio.charset.StandardCharsets;
import java.util.HashMap;
import java.util.Map;
import java.util.concurrent.TimeUnit;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.CsvSource;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.actuate.mail.MailHealthIndicator;
import org.springframework.context.ApplicationContext;
import org.springframework.data.redis.core.StringRedisTemplate;
import org.springframework.web.util.UriComponentsBuilder;

class OAuth2LoginFlowTest extends ControllerTest {

    private static final String CHALLENGE = "E9Melhoa2OwvFrEMTJguCHaoeK1t8URWbuGJSstw-cM";

    @Autowired
    private ApplicationContext context;

    @Autowired
    private StringRedisTemplate redisTemplate;

    @DisplayName("앱 스킴으로 돌아오면서 S256 확인값을 걸면 각 제공자 로그인 화면으로 보내고, 콜백 주소는 제공자별이다.")
    @ParameterizedTest
    @CsvSource({
            "google, https://accounts.google.com/o/oauth2/v2/auth",
            "kakao, https://kauth.kakao.com/oauth/authorize",
            "naver, https://nid.naver.com/oauth2.0/authorize"
    })
    void whenAppRedirectWithChallenge_thenGoesToProvider(String provider, String authorizeUri) {
        ExtractableResponse<Response> response = 시작(provider, Map.of(
                "frontend_redirect_uri", "moneyminder://oauth",
                "code_challenge", CHALLENGE,
                "code_challenge_method", "S256"));

        Map<String, String> query = new HashMap<>();
        UriComponentsBuilder.fromUriString(response.header("Location")).build().getQueryParams().toSingleValueMap()
                .forEach((key, value) -> query.put(key, URLDecoder.decode(value, StandardCharsets.UTF_8)));

        assertThat(response.statusCode()).isEqualTo(302);
        assertThat(response.header("Location")).startsWith(authorizeUri + "?");
        assertThat(query.get("redirect_uri"))
                .isEqualTo("http://localhost:" + RestAssured.port + "/login/oauth2/code/" + provider);
        assertThat(query).doesNotContainKey("code_challenge");
        assertThat(response.header("Set-Cookie")).isNull();
        assertThat(redisTemplate.getExpire("OAuth2AuthorizationRequest:" + query.get("state"), TimeUnit.SECONDS))
                .isBetween(590L, 600L);
    }

    @DisplayName("모르는 제공자로 시작하면 서버 오류가 아니라 거절한다.")
    @Test
    void whenUnknownProvider_thenRejected() {
        ExtractableResponse<Response> response = 시작("nobody", Map.of(
                "frontend_redirect_uri", "moneyminder://oauth",
                "code_challenge", CHALLENGE,
                "code_challenge_method", "S256"));

        assertThat(response.statusCode()).isEqualTo(401);
    }

    @DisplayName("카카오는 이메일 동의만 요청한다.")
    @Test
    void whenKakao_thenOnlyAccountEmailScope() {
        String location = 시작("kakao", Map.of(
                "frontend_redirect_uri", "moneyminder://oauth",
                "code_challenge", CHALLENGE,
                "code_challenge_method", "S256")).header("Location");

        assertThat(UriComponentsBuilder.fromUriString(location).build().getQueryParams().getFirst("scope"))
                .isEqualTo("account_email");
    }

    @DisplayName("앱 스킴으로 돌아오는데 확인값이 없거나 S256 이 아니면 제공자에게 보내지 않고 400 을 준다.")
    @Test
    void whenAppRedirectWithoutS256Challenge_thenBadRequest() {
        ExtractableResponse<Response> missing = 시작("google", Map.of("frontend_redirect_uri", "moneyminder://oauth"));
        ExtractableResponse<Response> plain = 시작("google", Map.of(
                "frontend_redirect_uri", "moneyminder://oauth",
                "code_challenge", CHALLENGE,
                "code_challenge_method", "plain"));
        ExtractableResponse<Response> noMethod = 시작("kakao", Map.of(
                "frontend_redirect_uri", "moneyminder://oauth",
                "code_challenge", CHALLENGE));
        ExtractableResponse<Response> malformed = 시작("naver", Map.of(
                "frontend_redirect_uri", "moneyminder://oauth",
                "code_challenge", "too-short",
                "code_challenge_method", "S256"));

        for (ExtractableResponse<Response> response : new ExtractableResponse[]{missing, plain, noMethod, malformed}) {
            assertThat(response.statusCode()).isEqualTo(400);
            assertThat(response.jsonPath().getString("message"))
                    .isEqualTo(ResultCode.OAUTH2_PKCE_REQUIRED.getMessage());
        }
    }

    @DisplayName("웹 주소로 돌아오면 확인값 없이도 제공자에게 보낸다.")
    @Test
    void whenWebRedirectWithoutChallenge_thenGoesToProvider() {
        ExtractableResponse<Response> response = 시작("google", Map.of("frontend_redirect_uri", "http://localhost:3000"));

        assertThat(response.statusCode()).isEqualTo(302);
        assertThat(response.header("Location")).startsWith("https://accounts.google.com/");
    }

    @DisplayName("허용되지 않은 주소로 돌아오겠다고 하면 제공자에게 보내지 않고 400 을 준다.")
    @Test
    void whenRedirectNotAllowed_thenBadRequest() {
        RestAssured.given().redirects().follow(false)
                .queryParam("frontend_redirect_uri", "evilapp://oauth")
                .queryParam("code_challenge", CHALLENGE)
                .queryParam("code_challenge_method", "S256")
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

    private ExtractableResponse<Response> 시작(String provider, Map<String, String> params) {
        return RestAssured.given().redirects().follow(false)
                .queryParams(params)
                .when().get("/oauth2/authorization/" + provider)
                .then().extract();
    }
}

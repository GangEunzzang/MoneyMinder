package com.moneyminder.domain.account.auth;

import static org.assertj.core.api.Assertions.assertThat;

import com.moneyminder.AuthHelper;
import com.moneyminder.ControllerTest;
import com.moneyminder.domain.account.auth.application.port.in.AuthUseCase;
import com.moneyminder.domain.account.auth.application.service.TokenService;
import com.moneyminder.domain.account.auth.domain.AuthUser;
import com.moneyminder.domain.account.auth.domain.SocialLogin;
import com.moneyminder.domain.account.auth.domain.type.AccountLink;
import com.moneyminder.domain.account.user.application.port.out.UserRepository;
import com.moneyminder.domain.ledger.paymentmethod.application.port.out.PaymentMethodRepository;
import com.moneyminder.domain.ledger.paymentmethod.domain.PaymentMethod;
import com.moneyminder.global.exception.ResultCode;
import io.restassured.RestAssured;
import io.restassured.http.ContentType;
import io.restassured.response.ExtractableResponse;
import io.restassured.response.Response;
import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.util.Base64;
import java.util.HashMap;
import java.util.Map;
import java.util.concurrent.TimeUnit;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.data.redis.core.StringRedisTemplate;
import org.springframework.http.HttpStatus;

class AuthControllerTest extends ControllerTest {

    private static final String EMAIL = "auth-flow@moneyminder.com";
    private static final String PASSWORD = "비밀번호1234";

    @Autowired
    private UserRepository userRepository;

    @Autowired
    private TokenService tokenService;

    @Autowired
    private AuthUseCase authUseCase;

    @Autowired
    private PaymentMethodRepository paymentMethodRepository;

    @Autowired
    private StringRedisTemplate redisTemplate;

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

    @DisplayName("액세스 토큰의 주체는 사용자 식별자이고 보호된 API 는 그 식별자로 호출자를 안다.")
    @Test
    void whenCallWithToken_thenCallerResolvedFromSubjectUserId() {
        가입();
        Long userId = userRepository.findByEmail(EMAIL).orElseThrow().getId();
        String accessToken = 로그인(PASSWORD).jsonPath().getString("data.accessToken");

        int created = RestAssured.given().header("Authorization", "Bearer " + accessToken)
                .contentType(ContentType.JSON)
                .body(Map.of("name", "신한카드", "kind", "CARD"))
                .when().post("/api/v1/payment-methods")
                .then().extract().statusCode();

        assertThat(tokenService.authenticate(accessToken).userId()).isEqualTo(userId);
        assertThat(created).isEqualTo(HttpStatus.OK.value());
        assertThat(paymentMethodRepository.findByUserId(userId))
                .extracting(PaymentMethod::getName)
                .containsExactly("신한카드");
    }

    @DisplayName("재발급받은 액세스 토큰도 같은 사용자 식별자를 가리킨다.")
    @Test
    void whenReissue_thenTokenForSameUserId() {
        가입();
        Long userId = userRepository.findByEmail(EMAIL).orElseThrow().getId();
        String refreshToken = 로그인(PASSWORD).jsonPath().getString("data.refreshToken");

        String reissued = 재발급(refreshToken).jsonPath().getString("data.accessToken");

        assertThat(tokenService.authenticate(reissued).userId()).isEqualTo(userId);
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

        ExtractableResponse<Response> reissue = 재발급(refreshToken);

        assertThat(reissue.statusCode()).isEqualTo(HttpStatus.OK.value());
        assertThat(reissue.jsonPath().getString("data.refreshToken")).isNotBlank().isNotEqualTo(refreshToken);
    }

    @DisplayName("리프레시 토큰은 본문으로만 받는다. 주소에 실어 보내면 400 이고 토큰은 그대로 살아 있다.")
    @Test
    void whenRefreshTokenInQuery_thenBadRequest() {
        가입();
        String refreshToken = 로그인(PASSWORD).jsonPath().getString("data.refreshToken");

        int inQuery = RestAssured.given().contentType(ContentType.JSON).queryParam("refreshToken", refreshToken)
                .when().post("/api/v1/auth/reissue")
                .then().extract().statusCode();
        int blank = RestAssured.given().contentType(ContentType.JSON)
                .body(Map.of("refreshToken", " "))
                .when().post("/api/v1/auth/reissue")
                .then().extract().statusCode();

        assertThat(inQuery).isEqualTo(HttpStatus.BAD_REQUEST.value());
        assertThat(blank).isEqualTo(HttpStatus.BAD_REQUEST.value());
        assertThat(재발급(refreshToken).statusCode()).isEqualTo(HttpStatus.OK.value());
    }

    @DisplayName("이미 가입한 이메일로 다시 가입하면 409 이고, 응답에 SQL 이 실리지 않는다.")
    @Test
    void whenSignupTwice_thenConflictWithoutSqlLeak() {
        가입();

        ExtractableResponse<Response> second = 가입();

        assertThat(second.statusCode()).isEqualTo(HttpStatus.CONFLICT.value());
        assertThat(second.body().asString()).doesNotContain("insert into").doesNotContain("Duplicate entry");
    }

    private ExtractableResponse<Response> 가입() {
        return RestAssured.given().contentType(ContentType.JSON)
                .body(Map.of("email", EMAIL, "password", PASSWORD, "name", "테스터"))
                .when().post("/api/v1/users/signup")
                .then().extract();
    }

    private ExtractableResponse<Response> 재발급(String refreshToken) {
        return RestAssured.given().contentType(ContentType.JSON)
                .body(Map.of("refreshToken", refreshToken))
                .when().post("/api/v1/auth/reissue")
                .then().extract();
    }

    private ExtractableResponse<Response> 로그인(String password) {
        return RestAssured.given().contentType(ContentType.JSON)
                .body(Map.of("email", EMAIL, "password", password))
                .when().post("/api/v1/users/login")
                .then().extract();
    }

    @DisplayName("일회용 로그인 코드는 토큰과 한 번만 바뀐다. 틀린 코드와 두 번째 시도는 401 이다.")
    @Test
    void whenExchangeLoginCode_thenTokensOnce() {
        가입();
        Long userId = userRepository.findByEmail(EMAIL).orElseThrow().getId();
        String code = authUseCase.issueLoginCode(회원(userId), null);

        ExtractableResponse<Response> wrong = 코드_교환("not-a-code");
        ExtractableResponse<Response> first = 코드_교환(code);
        ExtractableResponse<Response> second = 코드_교환(code);

        assertThat(wrong.statusCode()).isEqualTo(HttpStatus.UNAUTHORIZED.value());
        assertThat(first.statusCode()).isEqualTo(HttpStatus.OK.value());
        assertThat(first.jsonPath().getString("data.refreshToken")).isNotBlank();
        assertThat(tokenService.authenticate(first.jsonPath().getString("data.accessToken")).userId())
                .isEqualTo(userId);
        assertThat(second.statusCode()).isEqualTo(HttpStatus.UNAUTHORIZED.value());
        assertThat(second.jsonPath().getString("message")).isEqualTo(ResultCode.LOGIN_CODE_INVALID.getMessage());
    }

    @DisplayName("코드가 비었으면 400 이고, 코드의 주인이 탈퇴했으면 401 이다.")
    @Test
    void whenBlankOrOwnerGone_thenRejected() {
        String orphan = authUseCase.issueLoginCode(회원(987_654L), null);

        assertThat(코드_교환(" ").statusCode()).isEqualTo(HttpStatus.BAD_REQUEST.value());
        assertThat(코드_교환(orphan).statusCode()).isEqualTo(HttpStatus.UNAUTHORIZED.value());
    }

    @DisplayName("확인값을 걸고 낸 코드는 맞는 verifier 로만 바뀌고, 한 번 바뀌면 다시 쓰지 못한다.")
    @Test
    void whenChallengeBound_thenRightVerifierOnce() {
        Long userId = 가입한_회원();
        String code = authUseCase.issueLoginCode(회원(userId), s256(VERIFIER));

        ExtractableResponse<Response> right = 코드_교환(code, VERIFIER);
        ExtractableResponse<Response> reused = 코드_교환(code, VERIFIER);

        assertThat(right.statusCode()).isEqualTo(HttpStatus.OK.value());
        assertThat(tokenService.authenticate(right.jsonPath().getString("data.accessToken")).userId())
                .isEqualTo(userId);
        assertThat(reused.statusCode()).isEqualTo(HttpStatus.UNAUTHORIZED.value());
    }

    @DisplayName("확인값을 걸고 낸 코드는 verifier 가 틀리거나 없으면 401 이고, 그 시도로 코드는 버려진다.")
    @Test
    void whenWrongOrMissingVerifier_thenUnauthorizedAndConsumed() {
        Long userId = 가입한_회원();
        String wrongCode = authUseCase.issueLoginCode(회원(userId), s256(VERIFIER));
        String missingCode = authUseCase.issueLoginCode(회원(userId), s256(VERIFIER));

        ExtractableResponse<Response> wrong = 코드_교환(wrongCode, VERIFIER + "x");
        ExtractableResponse<Response> missing = 코드_교환(missingCode);

        assertThat(wrong.statusCode()).isEqualTo(HttpStatus.UNAUTHORIZED.value());
        assertThat(wrong.jsonPath().getString("message")).isEqualTo(ResultCode.LOGIN_CODE_INVALID.getMessage());
        assertThat(missing.statusCode()).isEqualTo(HttpStatus.UNAUTHORIZED.value());
        assertThat(코드_교환(wrongCode, VERIFIER).statusCode()).isEqualTo(HttpStatus.UNAUTHORIZED.value());
        assertThat(코드_교환(missingCode, VERIFIER).statusCode()).isEqualTo(HttpStatus.UNAUTHORIZED.value());
    }

    @DisplayName("확인값 없이 낸 코드는 verifier 를 함께 보내도 바뀐다.")
    @Test
    void whenNoChallenge_thenVerifierIgnored() {
        Long userId = 가입한_회원();
        String code = authUseCase.issueLoginCode(회원(userId), null);

        assertThat(코드_교환(code, "anything").statusCode()).isEqualTo(HttpStatus.OK.value());
    }

    @DisplayName("로그인한 회원은 5분짜리 연결 티켓을 받고, 토큰이 없으면 받지 못한다.")
    @Test
    void whenIssueLinkTicket_thenTicketForCaller() {
        Long userId = 가입한_회원();

        ExtractableResponse<Response> issued = RestAssured.given()
                .header("Authorization", "Bearer " + AuthHelper.getAccessToken(userId))
                .when().post("/api/v1/auth/link-ticket")
                .then().extract();
        int anonymous = RestAssured.given()
                .when().post("/api/v1/auth/link-ticket")
                .then().extract().statusCode();

        String ticket = issued.jsonPath().getString("data.ticket");

        assertThat(issued.statusCode()).isEqualTo(HttpStatus.OK.value());
        assertThat(ticket).isNotBlank();
        assertThat(redisTemplate.opsForValue().get("LinkTicket:" + ticket)).isEqualTo(String.valueOf(userId));
        assertThat(redisTemplate.getExpire("LinkTicket:" + ticket, TimeUnit.SECONDS)).isBetween(290L, 300L);
        assertThat(anonymous).isEqualTo(HttpStatus.UNAUTHORIZED.value());
    }

    private static final String VERIFIER = "dBjftJeZ4CVP-mB92K27uhbUJU1p1r_wW1gFWFOEjXk";

    private Long 가입한_회원() {
        가입();

        return userRepository.findByEmail(EMAIL).orElseThrow().getId();
    }

    private SocialLogin 회원(Long userId) {
        return SocialLogin.of(new AuthUser(userId, EMAIL, "테스터", "ROLE_USER"), AccountLink.NONE);
    }

    private static String s256(String verifier) {
        try {
            byte[] digest = MessageDigest.getInstance("SHA-256").digest(verifier.getBytes(StandardCharsets.US_ASCII));

            return Base64.getUrlEncoder().withoutPadding().encodeToString(digest);
        } catch (Exception e) {
            throw new IllegalStateException(e);
        }
    }

    private ExtractableResponse<Response> 코드_교환(String code) {
        return 코드_교환(code, null);
    }

    private ExtractableResponse<Response> 코드_교환(String code, String codeVerifier) {
        Map<String, String> body = new HashMap<>();
        body.put("code", code);
        if (codeVerifier != null) {
            body.put("codeVerifier", codeVerifier);
        }

        return RestAssured.given().contentType(ContentType.JSON).body(body)
                .when().post("/api/v1/auth/exchange")
                .then().extract();
    }
}

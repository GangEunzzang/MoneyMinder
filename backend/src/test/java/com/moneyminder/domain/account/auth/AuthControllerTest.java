package com.moneyminder.domain.account.auth;

import static org.assertj.core.api.Assertions.assertThat;

import com.moneyminder.ControllerTest;
import com.moneyminder.domain.account.auth.application.port.in.AuthUseCase;
import com.moneyminder.domain.account.auth.application.service.JwtProvider;
import com.moneyminder.domain.account.auth.domain.AuthUser;
import com.moneyminder.domain.account.user.application.port.out.UserRepository;
import com.moneyminder.domain.ledger.paymentmethod.application.port.out.PaymentMethodRepository;
import com.moneyminder.domain.ledger.paymentmethod.domain.PaymentMethod;
import com.moneyminder.global.exception.ResultCode;
import io.restassured.RestAssured;
import io.restassured.http.ContentType;
import io.restassured.response.ExtractableResponse;
import io.restassured.response.Response;
import java.util.Map;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.http.HttpStatus;

class AuthControllerTest extends ControllerTest {

    private static final String EMAIL = "auth-flow@moneyminder.com";
    private static final String PASSWORD = "비밀번호1234";

    @Autowired
    private UserRepository userRepository;

    @Autowired
    private JwtProvider jwtProvider;

    @Autowired
    private AuthUseCase authUseCase;

    @Autowired
    private PaymentMethodRepository paymentMethodRepository;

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

        assertThat(jwtProvider.getAuthentication(accessToken).getPrincipal()).isEqualTo(userId);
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

        assertThat(jwtProvider.getAuthentication(reissued).getPrincipal()).isEqualTo(userId);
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
        String code = authUseCase.issueLoginCode(new AuthUser(userId, EMAIL, "테스터", "ROLE_USER"), null);

        ExtractableResponse<Response> wrong = 코드_교환("not-a-code");
        ExtractableResponse<Response> first = 코드_교환(code);
        ExtractableResponse<Response> second = 코드_교환(code);

        assertThat(wrong.statusCode()).isEqualTo(HttpStatus.UNAUTHORIZED.value());
        assertThat(first.statusCode()).isEqualTo(HttpStatus.OK.value());
        assertThat(first.jsonPath().getString("data.refreshToken")).isNotBlank();
        assertThat(jwtProvider.getAuthentication(first.jsonPath().getString("data.accessToken")).getName())
                .isEqualTo(String.valueOf(userId));
        assertThat(second.statusCode()).isEqualTo(HttpStatus.UNAUTHORIZED.value());
        assertThat(second.jsonPath().getString("message")).isEqualTo(ResultCode.LOGIN_CODE_INVALID.getMessage());
    }

    @DisplayName("코드가 비었으면 400 이고, 코드의 주인이 탈퇴했으면 401 이다.")
    @Test
    void whenBlankOrOwnerGone_thenRejected() {
        String orphan = authUseCase.issueLoginCode(new AuthUser(987_654L, EMAIL, "없는사람", "ROLE_USER"), null);

        assertThat(코드_교환(" ").statusCode()).isEqualTo(HttpStatus.BAD_REQUEST.value());
        assertThat(코드_교환(orphan).statusCode()).isEqualTo(HttpStatus.UNAUTHORIZED.value());
    }

    private ExtractableResponse<Response> 코드_교환(String code) {
        return RestAssured.given().contentType(ContentType.JSON).body(Map.of("code", code))
                .when().post("/api/v1/auth/exchange")
                .then().extract();
    }
}

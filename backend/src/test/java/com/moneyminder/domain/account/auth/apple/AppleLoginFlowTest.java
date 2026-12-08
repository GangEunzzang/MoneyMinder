package com.moneyminder.domain.account.auth.apple;

import static com.moneyminder.domain.account.auth.apple.FakeApple.RAW_NONCE;
import static org.assertj.core.api.Assertions.assertThat;

import com.moneyminder.AuthHelper;
import com.moneyminder.ControllerTest;
import com.moneyminder.domain.account.auth.adapter.out.persistence.redis.repository.WithdrawnUserRedisRepository;
import com.moneyminder.domain.account.auth.application.port.out.AppleCredentialRepository;
import com.moneyminder.domain.account.auth.application.service.JwtProvider;
import com.moneyminder.domain.account.user.application.port.out.UserRepository;
import com.moneyminder.domain.account.user.domain.User;
import com.moneyminder.domain.account.user.domain.type.SocialType;
import com.moneyminder.global.exception.ResultCode;
import io.restassured.RestAssured;
import io.restassured.http.ContentType;
import io.restassured.response.ExtractableResponse;
import io.restassured.response.Response;
import java.util.HashMap;
import java.util.Map;
import org.junit.jupiter.api.AfterAll;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Nested;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.test.context.DynamicPropertyRegistry;
import org.springframework.test.context.DynamicPropertySource;

/**
 * Apple 의 키 · 토큰 · 폐기 엔드포인트만 가짜로 두고, 신원 토큰 검증부터 탈퇴 때 폐기까지 실제로 지난다.
 */
class AppleLoginFlowTest extends ControllerTest {

    private static final FakeApple APPLE = new FakeApple();
    private static final String DEVICE_EMAIL = "device-apple@moneyminder.local";

    @Autowired
    private UserRepository userRepository;

    @Autowired
    private AppleCredentialRepository credentialRepository;

    @Autowired
    private JwtProvider jwtProvider;

    @Autowired
    private WithdrawnUserRedisRepository withdrawnUserRedisRepository;

    @DynamicPropertySource
    static void apple(DynamicPropertyRegistry registry) {
        registry.add("auth.apple.base-url", APPLE::baseUrl);
        registry.add("auth.apple.team-id", () -> FakeApple.TEAM_ID);
        registry.add("auth.apple.key-id", () -> FakeApple.KEY_ID);
        registry.add("auth.apple.private-key", APPLE::clientPrivateKeyPem);
        registry.add("auth.apple.keys-refetch-interval", () -> "0s");
    }

    @BeforeEach
    void resetApple() {
        APPLE.reset();
    }

    @AfterEach
    void forgetWithdrawnUsers() {
        withdrawnUserRedisRepository.deleteAll();
    }

    @AfterAll
    static void stopApple() {
        APPLE.stop();
    }

    @Nested
    class 로그인 {

        @DisplayName("처음 로그인하면 APPLE 회원을 만들고 받은 이름을 쓰며, 인가 코드를 바꾼 리프레시 토큰을 둔다.")
        @Test
        void whenFirstSignIn_thenRegistered() {
            ExtractableResponse<Response> response = 애플_로그인(Map.of(
                    "identityToken", APPLE.token("apple-sub-1").email("hide@privaterelay.appleid.com").sign(),
                    "authorizationCode", "code-1",
                    "nonce", RAW_NONCE,
                    "fullName", "홍길동"));

            User user = userRepository.findBySocialAccount(SocialType.APPLE, "apple-sub-1").orElseThrow();
            assertThat(response.statusCode()).isEqualTo(200);
            assertThat(response.jsonPath().getString("data.refreshToken")).isNotBlank();
            assertThat(response.jsonPath().getString("data.link")).isNull();
            assertThat(principalOf(response)).isEqualTo(user.getId());
            assertThat(user.getEmail()).isEqualTo("hide@privaterelay.appleid.com");
            assertThat(user.getName()).isEqualTo("홍길동");
            assertThat(APPLE.tokenRequests()).singleElement()
                    .satisfies(request -> assertThat(request).containsEntry("code", "code-1"));
            assertThat(credentialRepository.findRefreshToken(user.getId())).contains("apple-refresh-1");
        }

        @DisplayName("이름을 받지 못하면 이메일 앞부분을 이름으로 쓴다.")
        @Test
        void whenNoFullName_thenEmailPrefix() {
            애플_로그인(요청(APPLE.token("apple-sub-2").email("abc123@privaterelay.appleid.com").sign()));

            assertThat(userRepository.findBySocialAccount(SocialType.APPLE, "apple-sub-2").orElseThrow().getName())
                    .isEqualTo("abc123");
        }

        @DisplayName("다시 로그인하면 이메일 · 이름이 없어도 subject 로 같은 회원에 들어오고 리프레시 토큰을 새것으로 바꾼다.")
        @Test
        void whenSignInAgain_thenSameUserBySubject() {
            Long first = principalOf(애플_로그인(Map.of(
                    "identityToken", APPLE.token("apple-sub-3").email("me@privaterelay.appleid.com").sign(),
                    "authorizationCode", "code-1", "nonce", RAW_NONCE, "fullName", "처음")));
            APPLE.issueRefreshToken("apple-refresh-2");

            Long second = principalOf(애플_로그인(Map.of(
                    "identityToken", APPLE.token("apple-sub-3").sign(),
                    "authorizationCode", "code-2", "nonce", RAW_NONCE)));

            assertThat(second).isEqualTo(first);
            assertThat(userRepository.getById(first).getName()).isEqualTo("처음");
            assertThat(userRepository.getById(first).getEmail()).isEqualTo("me@privaterelay.appleid.com");
            assertThat(credentialRepository.findRefreshToken(first)).contains("apple-refresh-2");
        }

        @DisplayName("처음부터 이메일이 없으면 subject 로 만든 자리표시 주소로 가입한다.")
        @Test
        void whenNoEmailAtAll_thenPlaceholder() {
            애플_로그인(요청(APPLE.token("apple-sub-4").sign()));

            assertThat(userRepository.findBySocialAccount(SocialType.APPLE, "apple-sub-4").orElseThrow().getEmail())
                    .isEqualTo("apple-sub-4@apple.invalid");
        }

        @DisplayName("Apple 이 인가 코드 교환을 거절해도 로그인은 된다. 폐기할 토큰만 없다.")
        @Test
        void whenExchangeFails_thenStillSignedIn() {
            APPLE.failTokenEndpoint(400);

            ExtractableResponse<Response> response = 애플_로그인(요청(APPLE.token("apple-sub-5").sign()));

            assertThat(response.statusCode()).isEqualTo(200);
            assertThat(credentialRepository.findRefreshToken(principalOf(response))).isEmpty();
        }

        @DisplayName("검증을 통과하지 못한 토큰은 401 이고 회원을 만들지 않는다.")
        @Test
        void whenInvalidToken_thenUnauthorized() {
            ExtractableResponse<Response> wrongAudience = 애플_로그인(요청(
                    APPLE.token("apple-sub-6").audience("com.other.app").sign()));
            ExtractableResponse<Response> wrongNonce = 애플_로그인(Map.of(
                    "identityToken", APPLE.token("apple-sub-6").sign(), "nonce", "replayed"));

            assertThat(wrongAudience.statusCode()).isEqualTo(401);
            assertThat(wrongAudience.jsonPath().getString("message"))
                    .isEqualTo(ResultCode.APPLE_IDENTITY_INVALID.getMessage());
            assertThat(wrongNonce.statusCode()).isEqualTo(401);
            assertThat(userRepository.findBySocialAccount(SocialType.APPLE, "apple-sub-6")).isEmpty();
        }

        @DisplayName("nonce 가 없으면 400 이다.")
        @Test
        void whenNonceMissing_thenBadRequest() {
            ExtractableResponse<Response> response = 애플_로그인(Map.of("identityToken", APPLE.token("s").sign()));

            assertThat(response.statusCode()).isEqualTo(400);
        }
    }

    @Nested
    class 기기_계정_연결 {

        @DisplayName("처음 보는 Apple 계정이면 기기 계정 행을 APPLE 회원으로 바꾸고 link=linked 를 준다.")
        @Test
        void whenNewAppleAccount_thenDeviceConverted() {
            User device = userRepository.save(User.normalCreate(DEVICE_EMAIL, "내 기기", "hashed"));

            ExtractableResponse<Response> response = 애플_로그인(티켓을_붙여(
                    요청(APPLE.token("apple-sub-10").email("link@privaterelay.appleid.com").sign()),
                    티켓(device.getId())));

            User converted = userRepository.getById(device.getId());
            assertThat(response.jsonPath().getString("data.link")).isEqualTo("linked");
            assertThat(principalOf(response)).isEqualTo(device.getId());
            assertThat(converted.getSocialType()).isEqualTo(SocialType.APPLE);
            assertThat(converted.getProviderId()).isEqualTo("apple-sub-10");
            assertThat(converted.getEmail()).isEqualTo("link@privaterelay.appleid.com");
            assertThat(credentialRepository.findRefreshToken(device.getId())).contains("apple-refresh-1");
        }

        @DisplayName("이미 있는 Apple 계정이면 그 계정으로 들어오고 기기 계정은 두며 link=existing 을 준다.")
        @Test
        void whenAppleAccountExists_thenExisting() {
            User apple = userRepository.save(
                    User.socialCreate("old@privaterelay.appleid.com", "기존", SocialType.APPLE, "apple-sub-11"));
            User device = userRepository.save(User.normalCreate(DEVICE_EMAIL, "내 기기", "hashed"));

            ExtractableResponse<Response> response = 애플_로그인(티켓을_붙여(
                    요청(APPLE.token("apple-sub-11").sign()), 티켓(device.getId())));

            assertThat(response.jsonPath().getString("data.link")).isEqualTo("existing");
            assertThat(principalOf(response)).isEqualTo(apple.getId());
            assertThat(userRepository.getById(device.getId()).getSocialType()).isEqualTo(SocialType.NORMAL);
        }

        @DisplayName("기기 계정이 아닌 회원의 티켓 · 없는 티켓 · 이미 쓴 티켓은 무시하고 link 없이 로그인한다.")
        @Test
        void whenTicketIgnored_thenNoLink() {
            User normal = userRepository.save(User.normalCreate("normal@moneyminder.com", "일반", "hashed"));
            User device = userRepository.save(User.normalCreate(DEVICE_EMAIL, "내 기기", "hashed"));
            String used = 티켓(device.getId());
            애플_로그인(티켓을_붙여(요청(APPLE.token("apple-sub-12").sign()), used));

            ExtractableResponse<Response> notDevice = 애플_로그인(티켓을_붙여(
                    요청(APPLE.token("apple-sub-13").sign()), 티켓(normal.getId())));
            ExtractableResponse<Response> unknown = 애플_로그인(티켓을_붙여(
                    요청(APPLE.token("apple-sub-14").sign()), "no-such-ticket"));
            ExtractableResponse<Response> reused = 애플_로그인(티켓을_붙여(
                    요청(APPLE.token("apple-sub-15").sign()), used));

            assertThat(notDevice.jsonPath().getString("data.link")).isNull();
            assertThat(unknown.jsonPath().getString("data.link")).isNull();
            assertThat(reused.jsonPath().getString("data.link")).isNull();
            assertThat(principalOf(notDevice)).isNotEqualTo(normal.getId());
            assertThat(userRepository.getById(normal.getId()).getSocialType()).isEqualTo(SocialType.NORMAL);
        }
    }

    @Nested
    class 탈퇴 {

        @DisplayName("Apple 회원이 탈퇴하면 받아 둔 리프레시 토큰을 Apple 에 폐기 요청하고 행을 지운다.")
        @Test
        void whenWithdraw_thenRevoked() {
            ExtractableResponse<Response> login = 애플_로그인(요청(APPLE.token("apple-sub-20").sign()));
            Long userId = principalOf(login);

            int status = RestAssured.given()
                    .header("Authorization", "Bearer " + login.jsonPath().getString("data.accessToken"))
                    .when().delete("/api/v1/users/me")
                    .then().extract().statusCode();

            assertThat(status).isEqualTo(200);
            assertThat(APPLE.revokeRequests()).singleElement().satisfies(request -> assertThat(request)
                    .containsEntry("token", "apple-refresh-1")
                    .containsEntry("token_type_hint", "refresh_token"));
            assertThat(credentialRepository.findRefreshToken(userId)).isEmpty();
            assertThat(userRepository.findBySocialAccount(SocialType.APPLE, "apple-sub-20")).isEmpty();
        }

        @DisplayName("받아 둔 토큰이 없는 회원이 탈퇴하면 Apple 을 부르지 않는다.")
        @Test
        void whenNoCredential_thenNoRevoke() {
            User user = userRepository.save(User.normalCreate("plain@moneyminder.com", "일반", "hashed"));

            RestAssured.given().header("Authorization", "Bearer " + AuthHelper.getAccessToken(user.getId()))
                    .when().delete("/api/v1/users/me")
                    .then().statusCode(200);

            assertThat(APPLE.revokeRequests()).isEmpty();
        }
    }

    private Map<String, String> 요청(String identityToken) {
        return Map.of("identityToken", identityToken, "authorizationCode", "code", "nonce", RAW_NONCE);
    }

    private Map<String, String> 티켓을_붙여(Map<String, String> request, String ticket) {
        Map<String, String> withTicket = new HashMap<>(request);
        withTicket.put("linkTicket", ticket);

        return withTicket;
    }

    private ExtractableResponse<Response> 애플_로그인(Map<String, String> body) {
        return RestAssured.given().contentType(ContentType.JSON)
                .body(body)
                .when().post("/api/v1/auth/apple")
                .then().extract();
    }

    private String 티켓(Long userId) {
        return RestAssured.given().header("Authorization", "Bearer " + AuthHelper.getAccessToken(userId))
                .when().post("/api/v1/auth/link-ticket")
                .then().statusCode(200)
                .extract().jsonPath().getString("data.ticket");
    }

    private Long principalOf(ExtractableResponse<Response> response) {
        assertThat(response.statusCode()).isEqualTo(200);

        return (Long) jwtProvider.getAuthentication(response.jsonPath().getString("data.accessToken")).getPrincipal();
    }
}

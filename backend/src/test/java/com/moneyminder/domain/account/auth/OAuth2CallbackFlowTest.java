package com.moneyminder.domain.account.auth;

import static org.assertj.core.api.Assertions.assertThat;

import com.moneyminder.AuthHelper;
import com.moneyminder.ControllerTest;
import com.moneyminder.domain.account.auth.application.service.TokenService;
import com.moneyminder.domain.account.user.application.port.out.UserRepository;
import com.moneyminder.domain.account.user.domain.User;
import com.moneyminder.domain.account.user.domain.type.SocialType;
import com.moneyminder.global.exception.ResultCode;
import com.sun.net.httpserver.HttpExchange;
import com.sun.net.httpserver.HttpServer;
import io.restassured.RestAssured;
import io.restassured.http.ContentType;
import io.restassured.response.ExtractableResponse;
import io.restassured.response.Response;
import java.io.IOException;
import java.io.OutputStream;
import java.io.UncheckedIOException;
import java.net.InetSocketAddress;
import java.net.URLDecoder;
import java.nio.charset.StandardCharsets;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import org.junit.jupiter.api.AfterAll;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Nested;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.data.redis.core.StringRedisTemplate;
import org.springframework.test.context.DynamicPropertyRegistry;
import org.springframework.test.context.DynamicPropertySource;
import org.springframework.web.util.UriComponentsBuilder;

/**
 * 제공자의 토큰·사용자 정보 엔드포인트만 가짜로 두고, 시작부터 코드 교환까지 실제 필터 체인을 지난다.
 * 요청 사이에 쿠키를 들고 다니지 않으므로 콜백은 Redis 에 둔 인가 요청만으로 이어져야 한다.
 */
class OAuth2CallbackFlowTest extends ControllerTest {

    private static final String APP_REDIRECT = "moneyminder://oauth";
    private static final String VERIFIER = "dBjftJeZ4CVP-mB92K27uhbUJU1p1r_wW1gFWFOEjXk";
    private static final String CHALLENGE = "E9Melhoa2OwvFrEMTJguCHaoeK1t8URWbuGJSstw-cM";
    private static final String DEVICE_EMAIL = "device-abc@moneyminder.local";

    private static final HttpServer PROVIDER = startProvider();
    private static volatile String userInfo = "{}";

    @Autowired
    private UserRepository userRepository;

    @Autowired
    private TokenService tokenService;

    @Autowired
    private StringRedisTemplate redisTemplate;

    @DynamicPropertySource
    static void providerEndpoints(DynamicPropertyRegistry registry) {
        String base = "http://127.0.0.1:" + PROVIDER.getAddress().getPort();

        for (String provider : List.of("google", "kakao", "naver")) {
            registry.add("spring.security.oauth2.client.provider." + provider + ".token-uri", () -> base + "/token");
            registry.add("spring.security.oauth2.client.provider." + provider + ".user-info-uri",
                    () -> base + "/userinfo");
        }
    }

    @AfterAll
    static void stopProvider() {
        PROVIDER.stop(0);
    }

    @Nested
    class 로그인 {

        @DisplayName("다른 인스턴스가 받은 것처럼 세션 없이 콜백이 와도 Redis 의 인가 요청으로 로그인을 마치고, state 는 한 번만 쓴다.")
        @Test
        void whenCallbackWithoutSession_thenCompletesFromRedis() {
            userInfo = google("g-1", "google@moneyminder.com", "구글");
            String state = 시작("google", null);

            assertThat(redisTemplate.hasKey(stateKey(state))).isTrue();

            ExtractableResponse<Response> callback = 콜백("google", state);
            Map<String, String> query = queryOf(callback);

            assertThat(callback.statusCode()).isEqualTo(302);
            assertThat(callback.header("Location")).startsWith(APP_REDIRECT + "?code=");
            assertThat(callback.header("Set-Cookie")).isNull();
            assertThat(query).doesNotContainKey("link");
            assertThat(redisTemplate.hasKey(stateKey(state))).isFalse();

            User user = userRepository.findBySocialAccount(SocialType.GOOGLE, "g-1").orElseThrow();
            assertThat(교환(query.get("code"), VERIFIER)).isEqualTo(user.getId());

            ExtractableResponse<Response> replay = 콜백("google", state);
            assertThat(replay.statusCode()).isEqualTo(401);
            assertThat(replay.jsonPath().getString("message")).isEqualTo(ResultCode.OAUTH2_LOGIN_FAILED.getMessage());
        }

        @DisplayName("콜백에서 받은 코드는 틀린 verifier 로 한 번 시도하면 맞는 verifier 로도 바꾸지 못한다.")
        @Test
        void whenWrongVerifier_thenCodeBurned() {
            userInfo = google("g-2", "google2@moneyminder.com", "구글");
            String code = queryOf(콜백("google", 시작("google", null))).get("code");

            assertThat(교환_응답(code, VERIFIER + "x").statusCode()).isEqualTo(401);
            assertThat(교환_응답(code, VERIFIER).statusCode()).isEqualTo(401);
        }

        @DisplayName("카카오는 id 를 식별자로, kakao_account 이메일과 닉네임으로 가입한다.")
        @Test
        void whenKakao_thenRegisteredFromKakaoAccount() {
            userInfo = """
                    {"id": 4312345678, "kakao_account": {"email": "kakao@moneyminder.com",
                     "profile": {"nickname": "카카오"}}}""";

            String code = queryOf(콜백("kakao", 시작("kakao", null))).get("code");

            User user = userRepository.findBySocialAccount(SocialType.KAKAO, "4312345678").orElseThrow();
            assertThat(user.getEmail()).isEqualTo("kakao@moneyminder.com");
            assertThat(user.getName()).isEqualTo("카카오");
            assertThat(교환(code, VERIFIER)).isEqualTo(user.getId());
        }

        @DisplayName("카카오 닉네임이 없으면 이메일 앞부분을 이름으로 쓴다.")
        @Test
        void whenKakaoWithoutNickname_thenEmailPrefixName() {
            userInfo = """
                    {"id": 77, "kakao_account": {"email": "nick-less@moneyminder.com"}}""";

            콜백("kakao", 시작("kakao", null));

            assertThat(userRepository.findBySocialAccount(SocialType.KAKAO, "77").orElseThrow().getName())
                    .isEqualTo("nick-less");
        }

        @DisplayName("네이버는 response 안의 값으로 가입한다.")
        @Test
        void whenNaver_thenRegisteredFromResponse() {
            userInfo = """
                    {"resultcode": "00", "response": {"id": "n-1", "email": "naver@moneyminder.com", "name": "네이버"}}""";

            String code = queryOf(콜백("naver", 시작("naver", null))).get("code");

            User user = userRepository.findBySocialAccount(SocialType.NAVER, "n-1").orElseThrow();
            assertThat(교환(code, VERIFIER)).isEqualTo(user.getId());
        }
    }

    @Nested
    class 기기_계정_연결 {

        @DisplayName("처음 보는 소셜 계정이면 기기 계정 행을 그대로 소셜 계정으로 바꾸고 link=linked 를 준다.")
        @Test
        void whenNewSocialAccount_thenDeviceRowConverted() {
            User device = userRepository.save(User.normalCreate(DEVICE_EMAIL, "내 기기", "hashed"));
            userInfo = google("g-10", "linked@moneyminder.com", "연결");

            Map<String, String> query = queryOf(콜백("google", 시작("google", 티켓(device.getId()))));

            assertThat(query.get("link")).isEqualTo("linked");
            assertThat(userRepository.getById(device.getId()).isDeviceAccount()).isTrue();
            assertThat(교환(query.get("code"), VERIFIER)).isEqualTo(device.getId());

            User converted = userRepository.getById(device.getId());
            assertThat(converted.getEmail()).isEqualTo("linked@moneyminder.com");
            assertThat(converted.getName()).isEqualTo("연결");
            assertThat(converted.getSocialType()).isEqualTo(SocialType.GOOGLE);
            assertThat(converted.getProviderId()).isEqualTo("g-10");
            assertThat(converted.isEmailVerified()).isTrue();
            assertThat(converted.getPassword()).isNull();
            assertThat(userRepository.findByEmail(DEVICE_EMAIL)).isEmpty();
        }

        @DisplayName("로그인을 시작한 폰임을 증명하지 못하면 기기 계정을 바꾸지 않고, 코드도 버린다.")
        @Test
        void whenVerifierWrong_thenDeviceUntouched() {
            User device = userRepository.save(User.normalCreate(DEVICE_EMAIL, "내 기기", "hashed"));
            userInfo = google("g-14", "victim@moneyminder.com", "연결");
            String code = queryOf(콜백("google", 시작("google", 티켓(device.getId())))).get("code");

            assertThat(교환_응답(code, VERIFIER + "x").statusCode()).isEqualTo(401);
            assertThat(교환_응답(code, VERIFIER).statusCode()).isEqualTo(401);

            assertThat(userRepository.getById(device.getId()).isDeviceAccount()).isTrue();
            assertThat(userRepository.findBySocialAccount(SocialType.GOOGLE, "g-14")).isEmpty();
        }

        @DisplayName("코드를 바꾸기 전에 같은 소셜 계정이 다른 곳에서 가입했으면 기기 계정은 두고 그 계정으로 들어온다.")
        @Test
        void whenSocialRegisteredBeforeExchange_thenLoginAsExisting() {
            User device = userRepository.save(User.normalCreate(DEVICE_EMAIL, "내 기기", "hashed"));
            userInfo = google("g-15", "race@moneyminder.com", "연결");
            String code = queryOf(콜백("google", 시작("google", 티켓(device.getId())))).get("code");
            User elsewhere = userRepository.save(
                    User.socialCreate("race@moneyminder.com", "먼저", SocialType.GOOGLE, "g-15"));

            assertThat(교환(code, VERIFIER)).isEqualTo(elsewhere.getId());
            assertThat(userRepository.getById(device.getId()).isDeviceAccount()).isTrue();
        }

        @DisplayName("확인값 없이 기기 계정을 이으려는 로그인은 웹으로 돌아가더라도 시작하지 못한다.")
        @Test
        void whenTicketWithoutChallenge_thenRejected() {
            ExtractableResponse<Response> response = RestAssured.given().redirects().follow(false)
                    .queryParams(Map.of("frontend_redirect_uri", "http://localhost:3000", "link_ticket", "any"))
                    .when().get("/oauth2/authorization/google")
                    .then().extract();

            assertThat(response.statusCode()).isEqualTo(400);
            assertThat(response.jsonPath().getString("message"))
                    .isEqualTo(ResultCode.OAUTH2_PKCE_REQUIRED.getMessage());
        }

        @DisplayName("이미 있는 소셜 계정이면 그 계정으로 들어오고 기기 계정은 그대로 두며 link=existing 을 준다.")
        @Test
        void whenSocialAccountExists_thenLoginAsExisting() {
            User social = userRepository.save(
                    User.socialCreate("existing@moneyminder.com", "기존", SocialType.KAKAO, "k-1"));
            User device = userRepository.save(User.normalCreate(DEVICE_EMAIL, "내 기기", "hashed"));
            userInfo = """
                    {"id": "k-1", "kakao_account": {"email": "existing@moneyminder.com"}}""";

            Map<String, String> query = queryOf(콜백("kakao", 시작("kakao", 티켓(device.getId()))));

            assertThat(query.get("link")).isEqualTo("existing");
            assertThat(교환(query.get("code"), VERIFIER)).isEqualTo(social.getId());
            User untouched = userRepository.getById(device.getId());
            assertThat(untouched.getEmail()).isEqualTo(DEVICE_EMAIL);
            assertThat(untouched.getSocialType()).isEqualTo(SocialType.NORMAL);
        }

        @DisplayName("소셜 이메일이 기기 계정이 아닌 다른 회원 것이면 지금처럼 409 사유로 앱에 돌려보낸다.")
        @Test
        void whenEmailOwnedByOtherUser_thenConflictRedirect() {
            userRepository.save(User.normalCreate("taken@moneyminder.com", "일반", "hashed"));
            User device = userRepository.save(User.normalCreate(DEVICE_EMAIL, "내 기기", "hashed"));
            userInfo = google("g-11", "taken@moneyminder.com", "남");

            ExtractableResponse<Response> callback = 콜백("google", 시작("google", 티켓(device.getId())));

            assertThat(callback.header("Location"))
                    .isEqualTo(APP_REDIRECT + "?error=" + ResultCode.EMAIL_REGISTERED_WITH_OTHER_LOGIN.name());
            assertThat(userRepository.getById(device.getId()).getEmail()).isEqualTo(DEVICE_EMAIL);
        }

        @DisplayName("기기 계정이 아닌 회원의 티켓이나 없는 티켓은 무시하고 보통 소셜 로그인을 한다.")
        @Test
        void whenTicketNotForDeviceOrUnknown_thenIgnored() {
            User normal = userRepository.save(User.normalCreate("normal@moneyminder.com", "일반", "hashed"));
            userInfo = google("g-12", "fresh@moneyminder.com", "새사람");

            Map<String, String> notDevice = queryOf(콜백("google", 시작("google", 티켓(normal.getId()))));
            Map<String, String> unknown = queryOf(콜백("google", 시작("google", "no-such-ticket")));

            User fresh = userRepository.findBySocialAccount(SocialType.GOOGLE, "g-12").orElseThrow();
            assertThat(notDevice).containsKey("code").doesNotContainKey("link");
            assertThat(unknown).containsKey("code").doesNotContainKey("link");
            assertThat(fresh.getId()).isNotEqualTo(normal.getId());
            assertThat(userRepository.getById(normal.getId()).getEmail()).isEqualTo("normal@moneyminder.com");
        }

        @DisplayName("티켓은 한 번만 쓴다. 두 번째 로그인에서는 연결하지 않는다.")
        @Test
        void whenTicketReused_thenSecondIgnored() {
            User device = userRepository.save(User.normalCreate(DEVICE_EMAIL, "내 기기", "hashed"));
            String ticket = 티켓(device.getId());
            userInfo = google("g-13", "once@moneyminder.com", "한번");

            Map<String, String> first = queryOf(콜백("google", 시작("google", ticket)));
            Map<String, String> second = queryOf(콜백("google", 시작("google", ticket)));

            assertThat(first.get("link")).isEqualTo("linked");
            assertThat(second).doesNotContainKey("link");
        }
    }

    private String 티켓(Long userId) {
        return RestAssured.given().header("Authorization", "Bearer " + AuthHelper.getAccessToken(userId))
                .when().post("/api/v1/auth/link-ticket")
                .then().statusCode(200)
                .extract().jsonPath().getString("data.ticket");
    }

    private String 시작(String provider, String linkTicket) {
        Map<String, String> params = new HashMap<>(Map.of(
                "frontend_redirect_uri", APP_REDIRECT,
                "code_challenge", CHALLENGE,
                "code_challenge_method", "S256"));
        if (linkTicket != null) {
            params.put("link_ticket", linkTicket);
        }

        ExtractableResponse<Response> response = RestAssured.given().redirects().follow(false)
                .queryParams(params)
                .when().get("/oauth2/authorization/" + provider)
                .then().extract();

        assertThat(response.statusCode()).isEqualTo(302);
        assertThat(response.header("Set-Cookie")).isNull();

        return URLDecoder.decode(UriComponentsBuilder.fromUriString(response.header("Location")).build()
                .getQueryParams().getFirst("state"), StandardCharsets.UTF_8);
    }

    private ExtractableResponse<Response> 콜백(String provider, String state) {
        return RestAssured.given().redirects().follow(false)
                .queryParam("code", "provider-code")
                .queryParam("state", state)
                .when().get("/login/oauth2/code/" + provider)
                .then().extract();
    }

    private Long 교환(String code, String verifier) {
        ExtractableResponse<Response> response = 교환_응답(code, verifier);
        assertThat(response.statusCode()).isEqualTo(200);

        return tokenService.authenticate(response.jsonPath().getString("data.accessToken")).userId();
    }

    private ExtractableResponse<Response> 교환_응답(String code, String verifier) {
        return RestAssured.given().contentType(ContentType.JSON)
                .body(Map.of("code", code, "codeVerifier", verifier))
                .when().post("/api/v1/auth/exchange")
                .then().extract();
    }

    private static Map<String, String> queryOf(ExtractableResponse<Response> callback) {
        return UriComponentsBuilder.fromUriString(callback.header("Location")).build()
                .getQueryParams().toSingleValueMap();
    }

    private static String stateKey(String state) {
        return "OAuth2AuthorizationRequest:" + state;
    }

    private static String google(String sub, String email, String name) {
        return """
                {"sub": "%s", "email": "%s", "name": "%s"}""".formatted(sub, email, name);
    }

    private static HttpServer startProvider() {
        try {
            HttpServer server = HttpServer.create(new InetSocketAddress("127.0.0.1", 0), 0);
            server.createContext("/token", exchange -> respond(exchange,
                    "{\"access_token\": \"provider-token\", \"token_type\": \"Bearer\", \"expires_in\": 3600}"));
            server.createContext("/userinfo", exchange -> respond(exchange, userInfo));
            server.start();

            return server;
        } catch (IOException e) {
            throw new UncheckedIOException(e);
        }
    }

    private static void respond(HttpExchange exchange, String body) throws IOException {
        exchange.getRequestBody().readAllBytes();
        byte[] bytes = body.getBytes(StandardCharsets.UTF_8);
        exchange.getResponseHeaders().add("Content-Type", "application/json;charset=UTF-8");
        exchange.sendResponseHeaders(200, bytes.length);
        try (OutputStream out = exchange.getResponseBody()) {
            out.write(bytes);
        }
    }
}

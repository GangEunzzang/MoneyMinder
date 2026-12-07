package com.moneyminder.domain.account.auth;

import static org.assertj.core.api.Assertions.assertThat;

import com.moneyminder.ControllerTest;
import com.moneyminder.domain.account.auth.adapter.out.persistence.redis.repository.WithdrawnUserRedisRepository;
import com.moneyminder.domain.account.auth.domain.CodeChallenge;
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
import java.net.InetSocketAddress;
import java.net.URI;
import java.nio.charset.StandardCharsets;
import java.util.HashMap;
import java.util.Map;
import java.util.concurrent.ConcurrentHashMap;
import org.junit.jupiter.api.AfterAll;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.test.context.DynamicPropertyRegistry;
import org.springframework.test.context.DynamicPropertySource;
import org.springframework.web.util.UriComponentsBuilder;

/**
 * 제공자 자리에 가짜 서버를 세우고 시작 → 제공자 응답 → 앱 복귀 → 코드 교환까지 실제 필터를 태운다.
 */
class SocialLoginRoundTripTest extends ControllerTest {

    private static final String APP_REDIRECT = "moneyminder://oauth";
    private static final String VERIFIER = "app-made-random-verifier-0123456789-abcdefghij";
    private static final String KAKAO_WITH_EMAIL = """
            {"id":4242,"properties":{"nickname":"옛별명"},"kakao_account":{"profile":{"nickname":"카카오별명"},
            "email":"kakao@moneyminder.com","is_email_valid":true,"is_email_verified":true}}""";
    private static final String KAKAO_NO_EMAIL = """
            {"id":4343,"kakao_account":{"profile":{"nickname":"이메일없음"}}}""";
    private static final String KAKAO_UNVERIFIED_EMAIL = """
            {"id":4444,"kakao_account":{"profile":{"nickname":"미인증"},
            "email":"someone-else@moneyminder.com","is_email_valid":true,"is_email_verified":false}}""";
    private static final String GOOGLE = """
            {"sub":"g-777","email":"google@moneyminder.com","name":"구글이름","email_verified":true}""";
    private static final String NAVER = """
            {"resultcode":"00","message":"success","response":{"id":"n-888","email":"naver@moneyminder.com","name":"네이버이름"}}""";

    private static final Map<String, String> PROFILES = new ConcurrentHashMap<>();
    private static final Map<String, String> TOKEN_REQUESTS = new ConcurrentHashMap<>();
    private static final HttpServer PROVIDER = startProvider();

    @Autowired
    private UserRepository userRepository;

    @Autowired
    private WithdrawnUserRedisRepository withdrawnUserRedisRepository;

    @DynamicPropertySource
    static void providers(DynamicPropertyRegistry registry) {
        String base = "http://localhost:" + PROVIDER.getAddress().getPort();

        for (String provider : new String[] {"google", "naver", "kakao"}) {
            String prefix = "spring.security.oauth2.client.provider." + provider;
            registry.add(prefix + ".authorization-uri", () -> base + "/" + provider + "/authorize");
            registry.add(prefix + ".token-uri", () -> base + "/" + provider + "/token");
            registry.add(prefix + ".user-info-uri", () -> base + "/" + provider + "/me");
        }
        registry.add("spring.security.oauth2.client.provider.google.user-name-attribute", () -> "sub");
        registry.add("spring.security.oauth2.client.registration.kakao.client-id", () -> "fake-kakao-id");
        registry.add("spring.security.oauth2.client.registration.kakao.client-secret", () -> "fake-kakao-secret");
    }

    @AfterAll
    static void stopProvider() {
        PROVIDER.stop(0);
    }

    @BeforeEach
    void profiles() {
        PROFILES.put("google", GOOGLE);
        PROFILES.put("naver", NAVER);
        PROFILES.put("kakao", KAKAO_WITH_EMAIL);
        TOKEN_REQUESTS.clear();
    }

    // 표를 비우면 식별자가 다시 1부터라, 앞 테스트에서 탈퇴한 번호를 새 회원이 물려받는다
    @AfterEach
    void forgetWithdrawnUsers() {
        withdrawnUserRedisRepository.deleteAll();
    }

    @DisplayName("카카오 로그인 한 바퀴: 회원번호로 가입되고, 받은 토큰으로 재발급 · 로그아웃 · 탈퇴가 된다.")
    @Test
    void kakaoRoundTrip() {
        ExtractableResponse<Response> tokens = 교환(로그인("kakao", null), VERIFIER);

        assertThat(tokens.statusCode()).isEqualTo(200);
        assertThat(tokens.jsonPath().getString("data.link")).isEqualTo("NONE");

        User user = userRepository.findBySocialAccount(SocialType.KAKAO, "4242").orElseThrow();
        assertThat(user.getEmail()).isEqualTo("kakao@moneyminder.com");
        assertThat(user.getName()).isEqualTo("카카오별명");
        assertThat(TOKEN_REQUESTS.get("kakao")).contains("client_id=fake-kakao-id", "client_secret=fake-kakao-secret");

        String refresh = tokens.jsonPath().getString("data.refreshToken");
        ExtractableResponse<Response> reissued = 재발급(refresh);
        assertThat(reissued.statusCode()).isEqualTo(200);
        assertThat(재발급(refresh).statusCode()).isEqualTo(401);

        String access = reissued.jsonPath().getString("data.accessToken");
        String rotated = reissued.jsonPath().getString("data.refreshToken");
        RestAssured.given().header("Authorization", "Bearer " + access).contentType(ContentType.JSON)
                .body(Map.of("refreshToken", rotated))
                .when().post("/api/v1/auth/logout")
                .then().statusCode(200);
        assertThat(재발급(rotated).statusCode()).isEqualTo(401);

        RestAssured.given().header("Authorization", "Bearer " + access)
                .when().delete("/api/v1/users/me")
                .then().statusCode(200);
        assertThat(userRepository.findBySocialAccount(SocialType.KAKAO, "4242")).isEmpty();
        RestAssured.given().header("Authorization", "Bearer " + access)
                .when().get("/api/v1/categories")
                .then().statusCode(401);
    }

    @DisplayName("카카오가 이메일을 주지 않아도 가입된다. 다시 들어오면 같은 회원이다.")
    @Test
    void kakaoWithoutEmail() {
        PROFILES.put("kakao", KAKAO_NO_EMAIL);

        assertThat(교환(로그인("kakao", null), VERIFIER).statusCode()).isEqualTo(200);
        assertThat(교환(로그인("kakao", null), VERIFIER).statusCode()).isEqualTo(200);

        User user = userRepository.findBySocialAccount(SocialType.KAKAO, "4343").orElseThrow();
        assertThat(user.getEmail()).isNull();
        assertThat(user.getName()).isEqualTo("이메일없음");
    }

    @DisplayName("이메일 없는 카카오 회원이 여럿이어도 서로 부딪히지 않는다.")
    @Test
    void manyKakaoMembersWithoutEmail() {
        PROFILES.put("kakao", KAKAO_NO_EMAIL);
        교환(로그인("kakao", null), VERIFIER);
        PROFILES.put("kakao", KAKAO_NO_EMAIL.replace("4343", "4545"));

        assertThat(교환(로그인("kakao", null), VERIFIER).statusCode()).isEqualTo(200);
        assertThat(userRepository.findBySocialAccount(SocialType.KAKAO, "4545")).isPresent();
    }

    @DisplayName("카카오가 인증됐다고 하지 않은 이메일은 받지 않는다.")
    @Test
    void kakaoUnverifiedEmailIsDropped() {
        PROFILES.put("kakao", KAKAO_UNVERIFIED_EMAIL);

        교환(로그인("kakao", null), VERIFIER);

        assertThat(userRepository.findBySocialAccount(SocialType.KAKAO, "4444").orElseThrow().getEmail()).isNull();
    }

    @DisplayName("구글 · 네이버도 같은 길로 한 바퀴 돈다.")
    @Test
    void googleAndNaverRoundTrip() {
        assertThat(교환(로그인("google", null), VERIFIER).statusCode()).isEqualTo(200);
        assertThat(교환(로그인("naver", null), VERIFIER).statusCode()).isEqualTo(200);

        assertThat(userRepository.findBySocialAccount(SocialType.GOOGLE, "g-777").orElseThrow().getEmail())
                .isEqualTo("google@moneyminder.com");
        assertThat(userRepository.findBySocialAccount(SocialType.NAVER, "n-888").orElseThrow().getName())
                .isEqualTo("네이버이름");
    }

    @DisplayName("구글 · 네이버는 이메일이 없으면 가입시키지 않고 앱으로 오류를 돌려준다.")
    @Test
    void googleWithoutEmail() {
        PROFILES.put("google", "{\"sub\":\"g-1\",\"name\":\"이름만\"}");

        URI back = 제공자_응답까지("google", null);

        assertThat(back.toString()).isEqualTo(APP_REDIRECT + "?error=" + ResultCode.OAUTH2_PROFILE_INCOMPLETE.name());
    }

    @DisplayName("코드를 가로채도 난수를 모르면 바꾸지 못한다. 한 번 틀리면 그 코드는 끝이다.")
    @Test
    void interceptedCodeIsUseless() {
        String code = 로그인("kakao", null);

        assertThat(교환(code, null).statusCode()).isEqualTo(401);
        assertThat(교환(code, VERIFIER).statusCode()).isEqualTo(401);

        String again = 로그인("kakao", null);
        assertThat(교환(again, "another-random-verifier-0123456789-abcdefghijk").statusCode()).isEqualTo(401);
        assertThat(교환(again, VERIFIER).statusCode()).isEqualTo(401);
    }

    @DisplayName("코드는 한 번만 바뀐다.")
    @Test
    void codeIsSingleUse() {
        String code = 로그인("kakao", null);

        assertThat(교환(code, VERIFIER).statusCode()).isEqualTo(200);
        assertThat(교환(code, VERIFIER).statusCode()).isEqualTo(401);
    }

    @DisplayName("로그인 없이 쓰던 기기 계정으로 처음 소셜 로그인하면 그 계정이 소셜 계정이 된다. 기록은 식별자째 따라온다.")
    @Test
    void deviceAccountBecomesSocialAccount() {
        기기_계정 device = 기기_계정_만들기("device-abc@moneyminder.local");

        ExtractableResponse<Response> tokens = 교환(로그인("kakao", device.연결_티켓()), VERIFIER);

        assertThat(tokens.jsonPath().getString("data.link")).isEqualTo("LINKED");
        User linked = userRepository.findBySocialAccount(SocialType.KAKAO, "4242").orElseThrow();
        assertThat(linked.getId()).isEqualTo(device.id());
        assertThat(linked.getEmail()).isEqualTo("kakao@moneyminder.com");
        assertThat(linked.getPassword()).isNull();
        assertThat(userRepository.findByEmail("device-abc@moneyminder.local")).isEmpty();

        assertThat(기기_로그인(device.email()).statusCode()).isNotEqualTo(200);
        assertThat(재발급(device.refreshToken()).statusCode()).isEqualTo(401);

        ExtractableResponse<Response> again = 교환(로그인("kakao", null), VERIFIER);
        assertThat(again.jsonPath().getString("data.link")).isEqualTo("NONE");
        assertThat(userRepository.findBySocialAccount(SocialType.KAKAO, "4242").orElseThrow().getId())
                .isEqualTo(device.id());
    }

    @DisplayName("연결은 코드를 바꿔 갈 때 일어난다. 제공자 응답만 받아 놓고 코드를 못 바꾸면 기기 계정은 그대로다.")
    @Test
    void linkHappensOnlyAtExchange() {
        기기_계정 device = 기기_계정_만들기("device-held@moneyminder.local");

        String code = 로그인("kakao", device.연결_티켓());

        assertThat(userRepository.findBySocialAccount(SocialType.KAKAO, "4242")).isEmpty();
        assertThat(교환(code, "someone-elses-verifier-0123456789-abcdefghijkl").statusCode()).isEqualTo(401);
        assertThat(userRepository.findBySocialAccount(SocialType.KAKAO, "4242")).isEmpty();
        assertThat(userRepository.findById(device.id()).orElseThrow().isGuest()).isTrue();
    }

    @DisplayName("그 소셜 계정으로 이미 가입한 회원이 있으면 기기 계정을 붙이지 않는다. 두 계정 모두 그대로 남는다.")
    @Test
    void existingSocialAccountIsNotOverwritten() {
        교환(로그인("kakao", null), VERIFIER);
        Long memberId = userRepository.findBySocialAccount(SocialType.KAKAO, "4242").orElseThrow().getId();
        기기_계정 device = 기기_계정_만들기("device-second@moneyminder.local");

        ExtractableResponse<Response> tokens = 교환(로그인("kakao", device.연결_티켓()), VERIFIER);

        assertThat(tokens.jsonPath().getString("data.link")).isEqualTo("ACCOUNT_EXISTS");
        assertThat(userRepository.findBySocialAccount(SocialType.KAKAO, "4242").orElseThrow().getId())
                .isEqualTo(memberId);
        assertThat(userRepository.findById(device.id()).orElseThrow().isGuest()).isTrue();
        assertThat(기기_로그인(device.email()).statusCode()).isEqualTo(200);
    }

    @DisplayName("게스트로 시작하면 식별자와 비밀값을 한 번 받고, 그 둘로 다시 들어온다. 서버에는 비밀값의 해시만 남는다.")
    @Test
    void guestStartsAndComesBack() {
        ExtractableResponse<Response> start = 게스트_시작();
        String guestId = start.jsonPath().getString("data.guestId");
        String secret = start.jsonPath().getString("data.secret");

        User guest = userRepository.findBySocialAccount(SocialType.GUEST, guestId).orElseThrow();
        assertThat(guest.getEmail()).isNull();
        assertThat(guest.getPassword()).isNotEqualTo(secret).doesNotContain(secret);
        assertThat(guest.isGuest()).isTrue();

        int withToken = RestAssured.given()
                .header("Authorization", "Bearer " + start.jsonPath().getString("data.accessToken"))
                .when().get("/api/v1/payment-methods").then().extract().statusCode();
        assertThat(withToken).isEqualTo(200);

        ExtractableResponse<Response> again = 게스트_로그인(guestId, secret);
        assertThat(again.statusCode()).isEqualTo(200);
        assertThat(again.jsonPath().getString("data.refreshToken")).isNotBlank();
    }

    @DisplayName("틀린 비밀값과 없는 게스트는 같은 응답을 받는다.")
    @Test
    void wrongGuestSecretLooksLikeMissingGuest() {
        String guestId = 게스트_시작().jsonPath().getString("data.guestId");

        ExtractableResponse<Response> wrongSecret = 게스트_로그인(guestId, "wrong-secret");
        ExtractableResponse<Response> noGuest = 게스트_로그인("no-such-guest", "wrong-secret");

        assertThat(wrongSecret.statusCode()).isEqualTo(401);
        assertThat(noGuest.statusCode()).isEqualTo(401);
        assertThat(wrongSecret.jsonPath().getString("message")).isEqualTo(noGuest.jsonPath().getString("message"));
    }

    @DisplayName("게스트가 처음 소셜 로그인하면 그 계정이 소셜 계정이 된다. 게스트 비밀값과 옛 세션은 거기서 끝난다.")
    @Test
    void guestBecomesSocialAccount() {
        ExtractableResponse<Response> start = 게스트_시작();
        String guestId = start.jsonPath().getString("data.guestId");
        String secret = start.jsonPath().getString("data.secret");
        Long guestUserId = userRepository.findBySocialAccount(SocialType.GUEST, guestId).orElseThrow().getId();

        ExtractableResponse<Response> tokens = 교환(
                로그인("kakao", 연결_티켓(start.jsonPath().getString("data.accessToken"))), VERIFIER);

        assertThat(tokens.jsonPath().getString("data.link")).isEqualTo("LINKED");
        User linked = userRepository.findBySocialAccount(SocialType.KAKAO, "4242").orElseThrow();
        assertThat(linked.getId()).isEqualTo(guestUserId);
        assertThat(linked.getPassword()).isNull();
        assertThat(userRepository.findBySocialAccount(SocialType.GUEST, guestId)).isEmpty();
        assertThat(게스트_로그인(guestId, secret).statusCode()).isEqualTo(401);
        assertThat(재발급(start.jsonPath().getString("data.refreshToken")).statusCode()).isEqualTo(401);
    }

    @DisplayName("그 소셜 계정으로 이미 가입한 회원이 있으면 게스트를 붙이지 않는다. 게스트는 계속 들어올 수 있다.")
    @Test
    void guestIsNotAttachedToExistingMember() {
        교환(로그인("kakao", null), VERIFIER);
        ExtractableResponse<Response> start = 게스트_시작();

        ExtractableResponse<Response> tokens = 교환(
                로그인("kakao", 연결_티켓(start.jsonPath().getString("data.accessToken"))), VERIFIER);

        assertThat(tokens.jsonPath().getString("data.link")).isEqualTo("ACCOUNT_EXISTS");
        assertThat(게스트_로그인(start.jsonPath().getString("data.guestId"), start.jsonPath().getString("data.secret"))
                .statusCode()).isEqualTo(200);
    }

    @DisplayName("게스트는 이메일 로그인 길로 들어오지 못하고, 소셜 회원은 게스트 길로 들어오지 못한다.")
    @Test
    void guestAndSocialDoorsDoNotCross() {
        교환(로그인("kakao", null), VERIFIER);

        assertThat(게스트_로그인("4242", "anything").statusCode()).isEqualTo(401);
    }

    @DisplayName("내 계정 조회는 로그인 종류와 이름을 돌려준다.")
    @Test
    void meTellsLoginType() {
        String guestToken = 게스트_시작().jsonPath().getString("data.accessToken");
        String kakaoToken = 교환(로그인("kakao", null), VERIFIER).jsonPath().getString("data.accessToken");

        assertThat(내_계정(guestToken).jsonPath().getString("data.loginType")).isEqualTo("GUEST");
        assertThat(내_계정(kakaoToken).jsonPath().getString("data.loginType")).isEqualTo("KAKAO");
        assertThat(내_계정(kakaoToken).jsonPath().getString("data.name")).isEqualTo("카카오별명");
        assertThat(RestAssured.given().when().get("/api/v1/users/me").then().extract().statusCode()).isEqualTo(401);
    }

    @DisplayName("연결 티켓은 한 번만 쓰인다. 다시 쓰면 그냥 로그인이다.")
    @Test
    void linkTicketIsSingleUse() {
        기기_계정 device = 기기_계정_만들기("device-once@moneyminder.local");
        String ticket = device.연결_티켓();
        교환(로그인("kakao", ticket), VERIFIER);
        PROFILES.put("kakao", KAKAO_NO_EMAIL);

        ExtractableResponse<Response> tokens = 교환(로그인("kakao", ticket), VERIFIER);

        assertThat(tokens.jsonPath().getString("data.link")).isEqualTo("NONE");
        assertThat(userRepository.findBySocialAccount(SocialType.KAKAO, "4343").orElseThrow().getId())
                .isNotEqualTo(device.id());
    }

    @DisplayName("이메일로 가입한 진짜 계정은 연결 티켓으로 소셜 계정이 되지 않는다.")
    @Test
    void realEmailAccountIsNotConverted() {
        기기_계정 real = 기기_계정_만들기("real-person@moneyminder.com");

        ExtractableResponse<Response> tokens = 교환(로그인("kakao", real.연결_티켓()), VERIFIER);

        assertThat(tokens.jsonPath().getString("data.link")).isEqualTo("NONE");
        assertThat(userRepository.findById(real.id()).orElseThrow().getSocialType()).isEqualTo(SocialType.NORMAL);
        assertThat(userRepository.findBySocialAccount(SocialType.KAKAO, "4242").orElseThrow().getId())
                .isNotEqualTo(real.id());
    }

    @DisplayName("연결 티켓은 로그인한 사람만 받는다.")
    @Test
    void linkTicketNeedsLogin() {
        RestAssured.given().when().post("/api/v1/auth/link-ticket").then().statusCode(401);
    }

    private String 로그인(String provider, String linkTicket) {
        URI back = 제공자_응답까지(provider, linkTicket);

        assertThat(back.toString()).startsWith(APP_REDIRECT + "?code=");

        return UriComponentsBuilder.fromUri(back).build().getQueryParams().getFirst("code");
    }

    private URI 제공자_응답까지(String provider, String linkTicket) {
        Map<String, String> params = new HashMap<>();
        params.put("frontend_redirect_uri", APP_REDIRECT);
        params.put("code_challenge", CodeChallenge.of(VERIFIER));
        if (linkTicket != null) {
            params.put("link_ticket", linkTicket);
        }

        ExtractableResponse<Response> start = RestAssured.given().redirects().follow(false).queryParams(params)
                .when().get("/oauth2/authorization/" + provider)
                .then().statusCode(302).extract();
        String state = UriComponentsBuilder.fromUriString(start.header("Location")).build()
                .getQueryParams().getFirst("state");

        ExtractableResponse<Response> callback = RestAssured.given().redirects().follow(false)
                .cookies(start.cookies())
                .urlEncodingEnabled(false)
                .queryParam("code", "provider-code").queryParam("state", state)
                .when().get("/login/oauth2/code/" + provider)
                .then().statusCode(302).extract();

        return URI.create(callback.header("Location"));
    }

    private ExtractableResponse<Response> 교환(String code, String verifier) {
        Map<String, String> body = new HashMap<>();
        body.put("code", code);
        if (verifier != null) {
            body.put("codeVerifier", verifier);
        }

        return RestAssured.given().contentType(ContentType.JSON).body(body)
                .when().post("/api/v1/auth/exchange")
                .then().extract();
    }

    private ExtractableResponse<Response> 재발급(String refreshToken) {
        return RestAssured.given().contentType(ContentType.JSON).body(Map.of("refreshToken", refreshToken))
                .when().post("/api/v1/auth/reissue")
                .then().extract();
    }

    private ExtractableResponse<Response> 게스트_시작() {
        return RestAssured.given().when().post("/api/v1/auth/guest").then().statusCode(200).extract();
    }

    private ExtractableResponse<Response> 게스트_로그인(String guestId, String secret) {
        return RestAssured.given().contentType(ContentType.JSON)
                .body(Map.of("guestId", guestId, "secret", secret))
                .when().post("/api/v1/auth/guest/login")
                .then().extract();
    }

    private ExtractableResponse<Response> 내_계정(String accessToken) {
        return RestAssured.given().header("Authorization", "Bearer " + accessToken)
                .when().get("/api/v1/users/me")
                .then().extract();
    }

    private String 연결_티켓(String accessToken) {
        return RestAssured.given().header("Authorization", "Bearer " + accessToken)
                .when().post("/api/v1/auth/link-ticket")
                .then().statusCode(200).extract().jsonPath().getString("data.ticket");
    }

    private ExtractableResponse<Response> 기기_로그인(String email) {
        return RestAssured.given().contentType(ContentType.JSON)
                .body(Map.of("email", email, "password", "device-password-1!"))
                .when().post("/api/v1/users/login")
                .then().extract();
    }

    private 기기_계정 기기_계정_만들기(String email) {
        RestAssured.given().contentType(ContentType.JSON)
                .body(Map.of("email", email, "name", "내 기기", "password", "device-password-1!"))
                .when().post("/api/v1/users/signup")
                .then().statusCode(200);
        ExtractableResponse<Response> login = 기기_로그인(email);

        return new 기기_계정(
                userRepository.findByEmail(email).orElseThrow().getId(), email,
                login.jsonPath().getString("data.accessToken"), login.jsonPath().getString("data.refreshToken"));
    }

    private record 기기_계정(Long id, String email, String accessToken, String refreshToken) {

        String 연결_티켓() {
            return RestAssured.given().header("Authorization", "Bearer " + accessToken)
                    .when().post("/api/v1/auth/link-ticket")
                    .then().statusCode(200).extract().jsonPath().getString("data.ticket");
        }
    }

    private static HttpServer startProvider() {
        try {
            HttpServer server = HttpServer.create(new InetSocketAddress("localhost", 0), 0);
            server.createContext("/", SocialLoginRoundTripTest::answer);
            server.start();

            return server;
        } catch (IOException e) {
            throw new IllegalStateException(e);
        }
    }

    private static void answer(HttpExchange exchange) throws IOException {
        String[] path = exchange.getRequestURI().getPath().split("/");
        String provider = path[1];
        String body = "{}";

        if ("token".equals(path[2])) {
            TOKEN_REQUESTS.put(provider, new String(exchange.getRequestBody().readAllBytes(), StandardCharsets.UTF_8));
            body = "{\"access_token\":\"provider-access\",\"token_type\":\"bearer\",\"expires_in\":3600}";
        } else if ("me".equals(path[2])) {
            body = PROFILES.get(provider);
        }

        byte[] bytes = body.getBytes(StandardCharsets.UTF_8);
        exchange.getResponseHeaders().add("Content-Type", "application/json;charset=UTF-8");
        exchange.sendResponseHeaders(200, bytes.length);
        exchange.getResponseBody().write(bytes);
        exchange.close();
    }
}

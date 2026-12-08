package com.moneyminder.domain.account.auth.apple;

import static com.moneyminder.domain.account.auth.apple.FakeApple.RAW_NONCE;
import static org.assertj.core.api.Assertions.assertThat;

import com.moneyminder.ControllerTest;
import com.moneyminder.domain.account.auth.adapter.out.persistence.redis.repository.WithdrawnUserRedisRepository;
import com.moneyminder.domain.account.auth.application.port.out.AppleCredentialRepository;
import com.moneyminder.domain.account.auth.application.service.JwtProvider;
import io.restassured.RestAssured;
import io.restassured.http.ContentType;
import io.restassured.response.ExtractableResponse;
import io.restassured.response.Response;
import java.util.Map;
import org.junit.jupiter.api.AfterAll;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.test.context.DynamicPropertyRegistry;
import org.springframework.test.context.DynamicPropertySource;

/**
 * 애플 개발자 계정의 키(.p8)가 아직 없을 때다. 로그인은 되고 토큰 교환 · 폐기만 건너뛴다.
 */
class AppleLoginWithoutKeysTest extends ControllerTest {

    private static final FakeApple APPLE = new FakeApple();

    @Autowired
    private AppleCredentialRepository credentialRepository;

    @Autowired
    private JwtProvider jwtProvider;

    @Autowired
    private WithdrawnUserRedisRepository withdrawnUserRedisRepository;

    @DynamicPropertySource
    static void apple(DynamicPropertyRegistry registry) {
        registry.add("auth.apple.base-url", APPLE::baseUrl);
    }

    @AfterEach
    void forgetWithdrawnUsers() {
        withdrawnUserRedisRepository.deleteAll();
    }

    @AfterAll
    static void stopApple() {
        APPLE.stop();
    }

    @DisplayName("키 설정 없이도 로그인과 탈퇴가 되고, Apple 토큰 엔드포인트는 한 번도 부르지 않는다.")
    @Test
    void whenKeysAbsent_thenSignInAndWithdrawWithoutTokenApi() {
        ExtractableResponse<Response> login = RestAssured.given().contentType(ContentType.JSON)
                .body(Map.of("identityToken", APPLE.token("apple-sub-30").sign(),
                        "authorizationCode", "code", "nonce", RAW_NONCE))
                .when().post("/api/v1/auth/apple")
                .then().extract();
        String accessToken = login.jsonPath().getString("data.accessToken");
        Long userId = (Long) jwtProvider.getAuthentication(accessToken).getPrincipal();
        credentialRepository.save(userId, "kept-before-keys-removed");

        int withdraw = RestAssured.given().header("Authorization", "Bearer " + accessToken)
                .when().delete("/api/v1/users/me")
                .then().extract().statusCode();

        assertThat(login.statusCode()).isEqualTo(200);
        assertThat(withdraw).isEqualTo(200);
        assertThat(APPLE.tokenRequests()).isEmpty();
        assertThat(APPLE.revokeRequests()).isEmpty();
        assertThat(credentialRepository.findRefreshToken(userId)).isEmpty();
    }
}

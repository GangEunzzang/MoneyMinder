package com.moneyminder.domain.account.auth.adapter.out.apple;

import static org.assertj.core.api.Assertions.assertThat;

import com.moneyminder.domain.account.auth.apple.FakeApple;
import com.moneyminder.domain.account.auth.properties.AppleProperties;
import com.nimbusds.jose.JWSAlgorithm;
import com.nimbusds.jose.crypto.ECDSAVerifier;
import com.nimbusds.jwt.JWTClaimsSet;
import com.nimbusds.jwt.SignedJWT;
import java.util.Map;
import org.junit.jupiter.api.AfterAll;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.springframework.web.client.RestClient;

class AppleTokenClientAdapterTest {

    private static final FakeApple APPLE = new FakeApple();

    @BeforeEach
    void setUp() {
        APPLE.reset();
    }

    @AfterAll
    static void stop() {
        APPLE.stop();
    }

    @DisplayName("키 설정이 있으면 인가 코드를 리프레시 토큰으로 바꾼다. client_secret 은 .p8 키로 서명한 ES256 JWT 다.")
    @Test
    void whenConfigured_thenExchangesWithSignedClientSecret() throws Exception {
        String refreshToken = client(true).exchange("auth-code-1").orElseThrow();

        Map<String, String> request = APPLE.tokenRequests().get(0);
        SignedJWT secret = SignedJWT.parse(request.get("client_secret"));
        JWTClaimsSet claims = secret.getJWTClaimsSet();
        assertThat(refreshToken).isEqualTo("apple-refresh-1");
        assertThat(request).containsEntry("client_id", FakeApple.BUNDLE_ID)
                .containsEntry("code", "auth-code-1")
                .containsEntry("grant_type", "authorization_code");
        assertThat(secret.getHeader().getAlgorithm()).isEqualTo(JWSAlgorithm.ES256);
        assertThat(secret.getHeader().getKeyID()).isEqualTo(FakeApple.KEY_ID);
        assertThat(secret.verify(new ECDSAVerifier(APPLE.clientKey().toPublicJWK()))).isTrue();
        assertThat(claims.getIssuer()).isEqualTo(FakeApple.TEAM_ID);
        assertThat(claims.getSubject()).isEqualTo(FakeApple.BUNDLE_ID);
        assertThat(claims.getAudience()).containsExactly(FakeApple.ISSUER);
        assertThat(claims.getExpirationTime()).isAfter(claims.getIssueTime());
    }

    @DisplayName(".env 한 줄에 \\n 글자로 줄바꿈을 적은 키도 읽는다.")
    @Test
    void whenKeyHasEscapedNewlines_thenStillSigns() {
        AppleTokenClientAdapter adapter = client(true, APPLE.clientPrivateKeyPem().replace("\n", "\\n"));

        assertThat(adapter.exchange("auth-code-2")).contains("apple-refresh-1");
    }

    @DisplayName("Apple 이 교환을 거절하면 예외 없이 비운다. 로그인은 막지 않는다.")
    @Test
    void whenExchangeRefused_thenEmpty() {
        APPLE.failTokenEndpoint(400);

        assertThat(client(true).exchange("used-code")).isEmpty();
    }

    @DisplayName("키 설정이 없으면 Apple 을 부르지 않는다.")
    @Test
    void whenNotConfigured_thenNoCalls() {
        AppleTokenClientAdapter adapter = client(false);

        assertThat(adapter.exchange("auth-code")).isEmpty();
        adapter.revoke("apple-refresh-1");

        assertThat(APPLE.tokenRequests()).isEmpty();
        assertThat(APPLE.revokeRequests()).isEmpty();
    }

    @DisplayName("폐기는 리프레시 토큰을 token_type_hint 와 함께 보낸다.")
    @Test
    void whenRevoke_thenPostsRefreshToken() {
        client(true).revoke("apple-refresh-9");

        assertThat(APPLE.revokeRequests()).singleElement().satisfies(request -> assertThat(request)
                .containsEntry("client_id", FakeApple.BUNDLE_ID)
                .containsEntry("token", "apple-refresh-9")
                .containsEntry("token_type_hint", "refresh_token")
                .containsKey("client_secret"));
    }

    @DisplayName("Apple 에 닿지 못해도 폐기는 예외를 던지지 않는다.")
    @Test
    void whenRevokeUnreachable_thenSwallowed() {
        AppleProperties properties = properties(true, APPLE.clientPrivateKeyPem());
        properties.setBaseUrl("http://127.0.0.1:1");

        new AppleTokenClientAdapter(properties, RestClient.builder()).revoke("apple-refresh-1");
    }

    private AppleTokenClientAdapter client(boolean configured) {
        return client(configured, APPLE.clientPrivateKeyPem());
    }

    private AppleTokenClientAdapter client(boolean configured, String privateKey) {
        return new AppleTokenClientAdapter(properties(configured, privateKey), RestClient.builder());
    }

    private AppleProperties properties(boolean configured, String privateKey) {
        AppleProperties properties = new AppleProperties();
        properties.setBaseUrl(APPLE.baseUrl());
        if (configured) {
            properties.setTeamId(FakeApple.TEAM_ID);
            properties.setKeyId(FakeApple.KEY_ID);
            properties.setPrivateKey(privateKey);
        }

        return properties;
    }
}

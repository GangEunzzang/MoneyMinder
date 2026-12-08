package com.moneyminder.domain.account.auth.adapter.out.apple;

import static com.moneyminder.domain.account.auth.apple.FakeApple.RAW_NONCE;
import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import com.moneyminder.domain.account.auth.apple.FakeApple;
import com.moneyminder.domain.account.auth.domain.AppleIdentity;
import com.moneyminder.domain.account.auth.properties.AppleProperties;
import com.moneyminder.global.exception.BaseException;
import com.moneyminder.global.exception.ResultCode;
import java.time.Clock;
import java.time.Duration;
import java.time.Instant;
import java.time.ZoneOffset;
import org.junit.jupiter.api.AfterAll;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.springframework.web.client.RestClient;

class AppleIdentityTokenVerifierTest {

    private static final FakeApple APPLE = new FakeApple();

    private MutableClock clock;
    private AppleIdentityTokenVerifier verifier;

    @BeforeEach
    void setUp() {
        APPLE.reset();
        clock = new MutableClock(Instant.now());
        verifier = verifierAt(APPLE.baseUrl());
    }

    @AfterAll
    static void stop() {
        APPLE.stop();
    }

    @DisplayName("Apple 키로 서명했고 iss · aud · exp · nonce 가 맞으면 subject 와 이메일을 돌려준다.")
    @Test
    void whenValid_thenIdentity() {
        String token = APPLE.token("001234.abc.0001").email("x7@privaterelay.appleid.com").sign();

        AppleIdentity identity = verifier.verify(token, RAW_NONCE);

        assertThat(identity.subject()).isEqualTo("001234.abc.0001");
        assertThat(identity.email()).isEqualTo("x7@privaterelay.appleid.com");
    }

    @DisplayName("두 번째 로그인처럼 이메일이 없으면 subject 로 만든 자리표시 주소를 쓴다.")
    @Test
    void whenNoEmail_thenPlaceholderFromSubject() {
        AppleIdentity identity = verifier.verify(APPLE.token("001234.abc.0002").sign(), RAW_NONCE);

        assertThat(identity.email()).isNull();
        assertThat(identity.emailOrPlaceholder()).isEqualTo("001234.abc.0002@apple.invalid");
    }

    @DisplayName("다른 앱에 발급된 토큰(aud 가 다름)은 거절한다.")
    @Test
    void whenWrongAudience_thenRejected() {
        assertRejected(APPLE.token("s").audience("com.other.app").sign(), RAW_NONCE);
    }

    @DisplayName("발급자가 Apple 이 아니면 거절한다.")
    @Test
    void whenWrongIssuer_thenRejected() {
        assertRejected(APPLE.token("s").issuer("https://evil.example.com").sign(), RAW_NONCE);
    }

    @DisplayName("만료된 토큰은 거절한다.")
    @Test
    void whenExpired_thenRejected() {
        assertRejected(APPLE.token("s").expiresAt(clock.instant().minus(Duration.ofMinutes(5))).sign(), RAW_NONCE);
    }

    @DisplayName("보낸 nonce 의 SHA-256 이 토큰의 nonce 와 다르거나 비었으면 거절한다.")
    @Test
    void whenNonceMismatch_thenRejected() {
        String token = APPLE.token("s").sign();

        assertRejected(token, "other-nonce");
        assertRejected(token, FakeApple.sha256Hex(RAW_NONCE));
        assertRejected(APPLE.token("s").nonce(RAW_NONCE).sign(), RAW_NONCE);
        assertRejected(APPLE.token("s").nonce(null).sign(), RAW_NONCE);
    }

    @DisplayName("JWT 가 아니거나 서명이 Apple 키와 다르면 거절한다.")
    @Test
    void whenMalformedOrForged_thenRejected() {
        assertRejected("not-a-jwt", RAW_NONCE);

        String genuine = APPLE.token("s").sign();
        String[] parts = genuine.split("\\.");
        String forged = parts[0] + "." + APPLE.token("someone-else").sign().split("\\.")[1] + "." + parts[2];

        assertRejected(forged, RAW_NONCE);
    }

    @DisplayName("모르는 kid 면 키 목록을 다시 받아 새 키로 검증한다.")
    @Test
    void whenUnknownKid_thenRefetchKeys() {
        verifier.verify(APPLE.token("s").sign(), RAW_NONCE);
        APPLE.rotateTo("kid-2");
        clock.advance(Duration.ofMinutes(2));

        AppleIdentity identity = verifier.verify(APPLE.token("rotated").sign(), RAW_NONCE);

        assertThat(identity.subject()).isEqualTo("rotated");
        assertThat(APPLE.keyFetches()).isEqualTo(2);
    }

    @DisplayName("아는 kid 면 다시 받지 않고, 모르는 kid 가 잇달아 와도 간격 안에서는 한 번만 받는다.")
    @Test
    void whenUnknownKidWithinInterval_thenNoSecondFetch() {
        verifier.verify(APPLE.token("s").sign(), RAW_NONCE);
        verifier.verify(APPLE.token("s").sign(), RAW_NONCE);
        APPLE.signWithUnpublished("kid-x");

        assertRejected(APPLE.token("s").sign(), RAW_NONCE);
        assertThat(APPLE.keyFetches()).isEqualTo(1);
    }

    @DisplayName("Apple 키를 받지 못하면 503 사유로 알린다.")
    @Test
    void whenKeysUnreachable_thenUnavailable() {
        AppleIdentityTokenVerifier offline = verifierAt("http://127.0.0.1:1");

        assertThatThrownBy(() -> offline.verify(APPLE.token("s").sign(), RAW_NONCE))
                .isInstanceOf(BaseException.class)
                .extracting("resultCode").isEqualTo(ResultCode.APPLE_KEYS_UNAVAILABLE);
    }

    private AppleIdentityTokenVerifier verifierAt(String baseUrl) {
        AppleProperties properties = new AppleProperties();
        properties.setBaseUrl(baseUrl);

        return new AppleIdentityTokenVerifier(properties, RestClient.builder(), clock);
    }

    private void assertRejected(String token, String rawNonce) {
        assertThatThrownBy(() -> verifier.verify(token, rawNonce))
                .isInstanceOf(BaseException.class)
                .extracting("resultCode").isEqualTo(ResultCode.APPLE_IDENTITY_INVALID);
    }

    private static final class MutableClock extends Clock {

        private Instant now;

        private MutableClock(Instant now) {
            this.now = now;
        }

        void advance(Duration duration) {
            now = now.plus(duration);
        }

        @Override
        public ZoneOffset getZone() {
            return ZoneOffset.UTC;
        }

        @Override
        public Clock withZone(java.time.ZoneId zone) {
            return this;
        }

        @Override
        public Instant instant() {
            return now;
        }
    }
}

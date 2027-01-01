package com.moneyminder.domain.account.auth.adapter.out.apple;

import com.moneyminder.domain.account.auth.application.port.out.AppleIdentityVerifier;
import com.moneyminder.domain.account.auth.domain.AppleIdentity;
import com.moneyminder.global.exception.BaseException;
import com.moneyminder.global.exception.ResultCode;
import com.moneyminder.global.http.TimeoutRequestFactory;
import com.nimbusds.jose.JOSEException;
import com.nimbusds.jose.JWSAlgorithm;
import com.nimbusds.jose.crypto.RSASSAVerifier;
import com.nimbusds.jose.jwk.JWK;
import com.nimbusds.jose.jwk.JWKSet;
import com.nimbusds.jose.jwk.RSAKey;
import com.nimbusds.jwt.JWTClaimsSet;
import com.nimbusds.jwt.SignedJWT;
import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.time.Clock;
import java.time.Duration;
import java.time.Instant;
import java.util.HexFormat;
import java.util.Map;
import java.util.Optional;
import java.util.stream.Collectors;
import lombok.extern.slf4j.Slf4j;
import org.apache.commons.lang3.StringUtils;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.stereotype.Component;
import org.springframework.web.client.RestClient;
import org.springframework.web.client.RestClientException;

@Slf4j
@Component
public class AppleIdentityTokenVerifier implements AppleIdentityVerifier {

    private static final String KEYS_PATH = "/auth/keys";
    private static final Duration CLOCK_SKEW = Duration.ofSeconds(60);

    private final AppleProperties properties;
    private final RestClient restClient;
    private final Clock clock;

    private Map<String, RSAKey> keys = Map.of();
    private Instant fetchedAt;

    @Autowired
    public AppleIdentityTokenVerifier(AppleProperties properties, RestClient.Builder builder) {
        this(properties, builder.requestFactory(TimeoutRequestFactory.create()), Clock.systemUTC());
    }

    AppleIdentityTokenVerifier(AppleProperties properties, RestClient.Builder builder, Clock clock) {
        this.properties = properties;
        this.restClient = builder.build();
        this.clock = clock;
    }

    @Override
    public AppleIdentity verify(String identityToken, String rawNonce) {
        SignedJWT jwt = parse(identityToken);

        if (!JWSAlgorithm.RS256.equals(jwt.getHeader().getAlgorithm()) || !signedByApple(jwt)) {
            throw invalid("서명");
        }

        JWTClaimsSet claims = claimsOf(jwt);

        if (!AppleProperties.ISSUER.equals(claims.getIssuer())) {
            throw invalid("iss");
        }
        if (claims.getAudience() == null || !claims.getAudience().contains(properties.getBundleId())) {
            throw invalid("aud");
        }
        if (claims.getExpirationTime() == null
                || claims.getExpirationTime().toInstant().plus(CLOCK_SKEW).isBefore(clock.instant())) {
            throw invalid("exp");
        }
        if (!nonceMatches(stringClaim(claims, "nonce"), rawNonce)) {
            throw invalid("nonce");
        }
        if (StringUtils.isBlank(claims.getSubject())) {
            throw invalid("sub");
        }

        return new AppleIdentity(claims.getSubject(), stringClaim(claims, "email"));
    }

    /**
     * 앱은 원래 nonce 의 SHA-256 을 Apple 에 넘기고 원래 값을 서버에 보낸다. 토큰을 가로채도 원래 값은 모른다.
     */
    static boolean nonceMatches(String tokenNonce, String rawNonce) {
        if (StringUtils.isAnyBlank(tokenNonce, rawNonce)) {
            return false;
        }

        return MessageDigest.isEqual(
                sha256Hex(rawNonce).getBytes(StandardCharsets.US_ASCII),
                tokenNonce.getBytes(StandardCharsets.US_ASCII));
    }

    static String sha256Hex(String value) {
        try {
            return HexFormat.of().formatHex(
                    MessageDigest.getInstance("SHA-256").digest(value.getBytes(StandardCharsets.UTF_8)));
        } catch (java.security.NoSuchAlgorithmException e) {
            throw new IllegalStateException(e);
        }
    }

    private boolean signedByApple(SignedJWT jwt) {
        String kid = jwt.getHeader().getKeyID();

        return Optional.ofNullable(kid)
                .flatMap(this::keyOf)
                .map(key -> verifies(jwt, key))
                .orElse(false);
    }

    private boolean verifies(SignedJWT jwt, RSAKey key) {
        try {
            return jwt.verify(new RSASSAVerifier(key));
        } catch (JOSEException e) {
            return false;
        }
    }

    /**
     * Apple 은 키를 돌려 쓴다. 모르는 kid 면 다시 받되, 아무 kid 로 Apple 을 두드리게 두지 않으려고 간격을 둔다.
     */
    private synchronized Optional<RSAKey> keyOf(String kid) {
        if (!keys.containsKey(kid) && mayRefetch()) {
            keys = fetchKeys();
            fetchedAt = clock.instant();
        }

        return Optional.ofNullable(keys.get(kid));
    }

    private boolean mayRefetch() {
        return fetchedAt == null
                || !clock.instant().isBefore(fetchedAt.plus(properties.getKeysRefetchInterval()));
    }

    private Map<String, RSAKey> fetchKeys() {
        try {
            String body = restClient.get()
                    .uri(properties.getBaseUrl() + KEYS_PATH)
                    .retrieve()
                    .body(String.class);

            return JWKSet.parse(body).getKeys().stream()
                    .filter(RSAKey.class::isInstance)
                    .filter(key -> key.getKeyID() != null)
                    .collect(Collectors.toMap(JWK::getKeyID, RSAKey.class::cast, (first, second) -> first));
        } catch (RestClientException | java.text.ParseException | NullPointerException e) {
            log.warn("Apple 공개 키를 받지 못했다: {}", e.getMessage());
            throw new BaseException(ResultCode.APPLE_KEYS_UNAVAILABLE);
        }
    }

    private SignedJWT parse(String identityToken) {
        try {
            return SignedJWT.parse(identityToken);
        } catch (java.text.ParseException | NullPointerException e) {
            throw invalid("형식");
        }
    }

    private JWTClaimsSet claimsOf(SignedJWT jwt) {
        try {
            return jwt.getJWTClaimsSet();
        } catch (java.text.ParseException e) {
            throw invalid("클레임");
        }
    }

    private String stringClaim(JWTClaimsSet claims, String name) {
        Object value = claims.getClaim(name);

        return value == null ? null : value.toString();
    }

    private BaseException invalid(String reason) {
        log.info("Apple 신원 토큰 거절: {}", reason);

        return new BaseException(ResultCode.APPLE_IDENTITY_INVALID);
    }
}

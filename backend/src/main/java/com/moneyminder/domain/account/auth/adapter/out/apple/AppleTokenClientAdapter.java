package com.moneyminder.domain.account.auth.adapter.out.apple;

import com.fasterxml.jackson.databind.JsonNode;
import com.moneyminder.domain.account.auth.application.port.out.AppleTokenClient;
import com.moneyminder.global.http.TimeoutRequestFactory;
import com.nimbusds.jose.JOSEException;
import com.nimbusds.jose.JWSAlgorithm;
import com.nimbusds.jose.JWSHeader;
import com.nimbusds.jose.crypto.ECDSASigner;
import com.nimbusds.jwt.JWTClaimsSet;
import com.nimbusds.jwt.SignedJWT;
import java.security.GeneralSecurityException;
import java.security.KeyFactory;
import java.security.interfaces.ECPrivateKey;
import java.security.spec.PKCS8EncodedKeySpec;
import java.time.Clock;
import java.time.Duration;
import java.time.Instant;
import java.util.Base64;
import java.util.Date;
import java.util.Optional;
import java.util.concurrent.atomic.AtomicBoolean;
import lombok.extern.slf4j.Slf4j;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.http.MediaType;
import org.springframework.stereotype.Component;
import org.springframework.util.LinkedMultiValueMap;
import org.springframework.util.MultiValueMap;
import org.springframework.web.client.RestClient;
import org.springframework.web.client.RestClientException;

/**
 * 탈퇴 때 Apple 토큰을 폐기하려면(TN3194) 가입 때 받은 인가 코드를 리프레시 토큰으로 바꿔 둬야 한다.
 * 토큰 값은 로그에 남기지 않는다.
 */
@Slf4j
@Component
public class AppleTokenClientAdapter implements AppleTokenClient {

    private static final Duration CLIENT_SECRET_LIFETIME = Duration.ofMinutes(5);

    private final AppleProperties properties;
    private final RestClient restClient;
    private final Clock clock;
    private final AtomicBoolean skipLogged = new AtomicBoolean();

    @Autowired
    public AppleTokenClientAdapter(AppleProperties properties, RestClient.Builder builder) {
        this(properties, builder.requestFactory(TimeoutRequestFactory.create()), Clock.systemUTC());
    }

    AppleTokenClientAdapter(AppleProperties properties, RestClient.Builder builder, Clock clock) {
        this.properties = properties;
        this.restClient = builder.build();
        this.clock = clock;
    }

    @Override
    public Optional<String> exchange(String authorizationCode) {
        if (!configured()) {
            return Optional.empty();
        }

        MultiValueMap<String, String> form = baseForm();
        form.add("code", authorizationCode);
        form.add("grant_type", "authorization_code");

        try {
            JsonNode body = post("/auth/token", form).body(JsonNode.class);
            JsonNode refreshToken = body == null ? null : body.get("refresh_token");

            if (refreshToken == null || refreshToken.asText().isBlank()) {
                log.warn("Apple 토큰 교환 응답에 리프레시 토큰이 없다");
                return Optional.empty();
            }

            return Optional.of(refreshToken.asText());
        } catch (RestClientException | IllegalStateException e) {
            log.warn("Apple 토큰 교환 실패: {}", e.getClass().getSimpleName());
            return Optional.empty();
        }
    }

    @Override
    public void revoke(String refreshToken) {
        if (!configured()) {
            return;
        }

        MultiValueMap<String, String> form = baseForm();
        form.add("token", refreshToken);
        form.add("token_type_hint", "refresh_token");

        try {
            post("/auth/revoke", form).toBodilessEntity();
        } catch (RestClientException | IllegalStateException e) {
            log.warn("Apple 토큰 폐기 실패: {}", e.getClass().getSimpleName());
        }
    }

    private boolean configured() {
        if (properties.canCallTokenApi()) {
            return true;
        }

        if (skipLogged.compareAndSet(false, true)) {
            log.warn("APPLE_TEAM_ID · APPLE_KEY_ID · APPLE_PRIVATE_KEY 가 없어 Apple 토큰 교환 · 폐기를 건너뛴다");
        }

        return false;
    }

    private RestClient.ResponseSpec post(String path, MultiValueMap<String, String> form) {
        return restClient.post()
                .uri(properties.getBaseUrl() + path)
                .contentType(MediaType.APPLICATION_FORM_URLENCODED)
                .body(form)
                .retrieve();
    }

    private MultiValueMap<String, String> baseForm() {
        MultiValueMap<String, String> form = new LinkedMultiValueMap<>();
        form.add("client_id", properties.getBundleId());
        form.add("client_secret", clientSecret());

        return form;
    }

    String clientSecret() {
        Instant now = clock.instant();
        JWTClaimsSet claims = new JWTClaimsSet.Builder()
                .issuer(properties.getTeamId())
                .issueTime(Date.from(now))
                .expirationTime(Date.from(now.plus(CLIENT_SECRET_LIFETIME)))
                .audience(AppleProperties.ISSUER)
                .subject(properties.getBundleId())
                .build();
        SignedJWT jwt = new SignedJWT(
                new JWSHeader.Builder(JWSAlgorithm.ES256).keyID(properties.getKeyId()).build(), claims);

        try {
            jwt.sign(new ECDSASigner(privateKey()));
        } catch (JOSEException e) {
            throw new IllegalStateException("Apple client_secret 서명 실패", e);
        }

        return jwt.serialize();
    }

    /**
     * .env 한 줄에 담느라 줄바꿈이 \n 글자로 들어와도, PEM 머리말이 빠져도 읽는다.
     */
    private ECPrivateKey privateKey() {
        String base64 = properties.getPrivateKey()
                .replace("\\n", "\n")
                .replaceAll("-----(BEGIN|END) PRIVATE KEY-----", "")
                .replaceAll("\\s", "");

        try {
            return (ECPrivateKey) KeyFactory.getInstance("EC")
                    .generatePrivate(new PKCS8EncodedKeySpec(Base64.getDecoder().decode(base64)));
        } catch (GeneralSecurityException | IllegalArgumentException | ClassCastException e) {
            throw new IllegalStateException("APPLE_PRIVATE_KEY 를 읽지 못했다", e);
        }
    }
}

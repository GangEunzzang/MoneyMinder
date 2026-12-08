package com.moneyminder.domain.account.auth.apple;

import com.nimbusds.jose.JOSEException;
import com.nimbusds.jose.JWSAlgorithm;
import com.nimbusds.jose.JWSHeader;
import com.nimbusds.jose.crypto.RSASSASigner;
import com.nimbusds.jose.jwk.Curve;
import com.nimbusds.jose.jwk.ECKey;
import com.nimbusds.jose.jwk.JWKSet;
import com.nimbusds.jose.jwk.RSAKey;
import com.nimbusds.jose.jwk.gen.ECKeyGenerator;
import com.nimbusds.jose.jwk.gen.RSAKeyGenerator;
import com.nimbusds.jwt.JWTClaimsSet;
import com.nimbusds.jwt.SignedJWT;
import com.sun.net.httpserver.HttpExchange;
import com.sun.net.httpserver.HttpServer;
import java.io.IOException;
import java.io.OutputStream;
import java.io.UncheckedIOException;
import java.net.InetSocketAddress;
import java.net.URLDecoder;
import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.security.NoSuchAlgorithmException;
import java.time.Instant;
import java.util.ArrayList;
import java.util.Base64;
import java.util.Collections;
import java.util.Date;
import java.util.HexFormat;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.concurrent.atomic.AtomicInteger;

/**
 * appleid.apple.com 의 키 · 토큰 · 폐기 엔드포인트를 흉내 낸다. 신원 토큰은 여기 키로 서명한다.
 */
public final class FakeApple {

    public static final String ISSUER = "https://appleid.apple.com";
    public static final String BUNDLE_ID = "com.gangeunzzang.moneyminder";
    public static final String TEAM_ID = "TEAM123456";
    public static final String KEY_ID = "KEY1234567";
    public static final String RAW_NONCE = "raw-nonce-0123456789";

    private static final AtomicInteger KID_SEQUENCE = new AtomicInteger();

    private final HttpServer server;
    private final AtomicInteger keyFetches = new AtomicInteger();
    private final List<Map<String, String>> tokenRequests = Collections.synchronizedList(new ArrayList<>());
    private final List<Map<String, String>> revokeRequests = Collections.synchronizedList(new ArrayList<>());
    private final ECKey clientKey;

    private volatile List<RSAKey> published;
    private volatile RSAKey signing;
    private volatile int tokenStatus = 200;
    private volatile String issuedRefreshToken = "apple-refresh-1";

    public FakeApple() {
        signing = rsa(freshKid());
        published = List.of(signing);
        clientKey = ec();
        server = start();
    }

    public String baseUrl() {
        return "http://127.0.0.1:" + server.getAddress().getPort();
    }

    public void stop() {
        server.stop(0);
    }

    /** Apple 은 같은 kid 에 다른 키를 싣지 않는다. 테스트마다 새 kid 로 시작한다. */
    public void reset() {
        signing = rsa(freshKid());
        published = List.of(signing);
        keyFetches.set(0);
        tokenRequests.clear();
        revokeRequests.clear();
        tokenStatus = 200;
        issuedRefreshToken = "apple-refresh-1";
    }

    /** 새 키로 서명하고 키 목록에도 올린다. 옛 키는 목록에서 뺀다. */
    public void rotateTo(String kid) {
        signing = rsa(kid);
        published = List.of(signing);
    }

    /** 목록에 없는 키로 서명한다. */
    public void signWithUnpublished(String kid) {
        signing = rsa(kid);
    }

    public void failTokenEndpoint(int status) {
        tokenStatus = status;
    }

    public void issueRefreshToken(String refreshToken) {
        issuedRefreshToken = refreshToken;
    }

    public int keyFetches() {
        return keyFetches.get();
    }

    public List<Map<String, String>> tokenRequests() {
        return List.copyOf(tokenRequests);
    }

    public List<Map<String, String>> revokeRequests() {
        return List.copyOf(revokeRequests);
    }

    public ECKey clientKey() {
        return clientKey;
    }

    public String clientPrivateKeyPem() {
        try {
            String base64 = Base64.getMimeEncoder(64, "\n".getBytes(StandardCharsets.US_ASCII))
                    .encodeToString(clientKey.toECPrivateKey().getEncoded());

            return "-----BEGIN PRIVATE KEY-----\n" + base64 + "\n-----END PRIVATE KEY-----";
        } catch (JOSEException e) {
            throw new IllegalStateException(e);
        }
    }

    public TokenBuilder token(String subject) {
        return new TokenBuilder(subject);
    }

    public static String sha256Hex(String value) {
        try {
            return HexFormat.of().formatHex(
                    MessageDigest.getInstance("SHA-256").digest(value.getBytes(StandardCharsets.UTF_8)));
        } catch (NoSuchAlgorithmException e) {
            throw new IllegalStateException(e);
        }
    }

    public final class TokenBuilder {

        private final JWTClaimsSet.Builder claims;

        private TokenBuilder(String subject) {
            Instant now = Instant.now();
            claims = new JWTClaimsSet.Builder()
                    .issuer(ISSUER)
                    .audience(BUNDLE_ID)
                    .subject(subject)
                    .issueTime(Date.from(now))
                    .expirationTime(Date.from(now.plusSeconds(600)))
                    .claim("nonce", sha256Hex(RAW_NONCE));
        }

        public TokenBuilder issuer(String issuer) {
            claims.issuer(issuer);
            return this;
        }

        public TokenBuilder audience(String audience) {
            claims.audience(audience);
            return this;
        }

        public TokenBuilder expiresAt(Instant expiresAt) {
            claims.expirationTime(Date.from(expiresAt));
            return this;
        }

        public TokenBuilder nonce(String nonce) {
            claims.claim("nonce", nonce);
            return this;
        }

        public TokenBuilder email(String email) {
            claims.claim("email", email);
            return this;
        }

        public String sign() {
            RSAKey key = signing;
            SignedJWT jwt = new SignedJWT(
                    new JWSHeader.Builder(JWSAlgorithm.RS256).keyID(key.getKeyID()).build(), claims.build());
            try {
                jwt.sign(new RSASSASigner(key));
            } catch (JOSEException e) {
                throw new IllegalStateException(e);
            }

            return jwt.serialize();
        }
    }

    private HttpServer start() {
        try {
            HttpServer http = HttpServer.create(new InetSocketAddress("127.0.0.1", 0), 0);
            http.createContext("/auth/keys", exchange -> {
                keyFetches.incrementAndGet();
                respond(exchange, 200, new JWKSet(new ArrayList<>(published)).toPublicJWKSet().toString());
            });
            http.createContext("/auth/token", exchange -> {
                tokenRequests.add(form(exchange));
                respond(exchange, tokenStatus, tokenStatus == 200
                        ? "{\"access_token\":\"a\",\"token_type\":\"Bearer\",\"expires_in\":3600,"
                        + "\"refresh_token\":\"" + issuedRefreshToken + "\",\"id_token\":\"x\"}"
                        : "{\"error\":\"invalid_grant\"}");
            });
            http.createContext("/auth/revoke", exchange -> {
                revokeRequests.add(form(exchange));
                respond(exchange, 200, "");
            });
            http.start();

            return http;
        } catch (IOException e) {
            throw new UncheckedIOException(e);
        }
    }

    private static Map<String, String> form(HttpExchange exchange) throws IOException {
        String body = new String(exchange.getRequestBody().readAllBytes(), StandardCharsets.UTF_8);
        Map<String, String> form = new LinkedHashMap<>();
        for (String pair : body.split("&")) {
            int cut = pair.indexOf('=');
            if (cut > 0) {
                form.put(URLDecoder.decode(pair.substring(0, cut), StandardCharsets.UTF_8),
                        URLDecoder.decode(pair.substring(cut + 1), StandardCharsets.UTF_8));
            }
        }
        return form;
    }

    private static void respond(HttpExchange exchange, int status, String body) throws IOException {
        byte[] bytes = body.getBytes(StandardCharsets.UTF_8);
        exchange.getResponseHeaders().add("Content-Type", "application/json;charset=UTF-8");
        exchange.sendResponseHeaders(status, bytes.length == 0 ? -1 : bytes.length);
        try (OutputStream out = exchange.getResponseBody()) {
            out.write(bytes);
        }
    }

    private static String freshKid() {
        return "kid-" + KID_SEQUENCE.incrementAndGet();
    }

    private static RSAKey rsa(String kid) {
        try {
            return new RSAKeyGenerator(2048).keyID(kid).generate();
        } catch (JOSEException e) {
            throw new IllegalStateException(e);
        }
    }

    private static ECKey ec() {
        try {
            return new ECKeyGenerator(Curve.P_256).keyID(KEY_ID).generate();
        } catch (JOSEException e) {
            throw new IllegalStateException(e);
        }
    }
}

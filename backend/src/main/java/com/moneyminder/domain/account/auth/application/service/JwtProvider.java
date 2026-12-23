package com.moneyminder.domain.account.auth.application.service;

import com.moneyminder.domain.account.auth.application.port.in.TokenUseCase;
import com.moneyminder.domain.account.auth.application.port.out.RefreshTokenRepository;
import com.moneyminder.domain.account.auth.application.port.out.UserDirectory;
import com.moneyminder.domain.account.auth.application.port.out.WithdrawnUserRepository;
import com.moneyminder.domain.account.auth.domain.AuthUser;
import com.moneyminder.domain.account.auth.domain.RefreshToken;
import com.moneyminder.domain.account.auth.domain.TokenInfo;
import com.moneyminder.domain.account.auth.properties.TokenProperties;
import com.moneyminder.global.exception.BaseException;
import com.moneyminder.global.exception.ResultCode;
import io.jsonwebtoken.Claims;
import io.jsonwebtoken.ExpiredJwtException;
import io.jsonwebtoken.JwtException;
import io.jsonwebtoken.Jwts;
import io.jsonwebtoken.MalformedJwtException;
import io.jsonwebtoken.SignatureAlgorithm;
import io.jsonwebtoken.UnsupportedJwtException;
import io.jsonwebtoken.io.Decoders;
import io.jsonwebtoken.security.Keys;
import jakarta.annotation.PostConstruct;
import jakarta.servlet.http.HttpServletRequest;
import java.security.Key;
import java.time.Instant;
import java.util.Collections;
import java.util.Date;
import java.util.Optional;
import java.util.UUID;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.core.Authentication;
import org.springframework.security.core.authority.SimpleGrantedAuthority;
import org.springframework.stereotype.Component;
import org.springframework.util.StringUtils;

@Slf4j
@RequiredArgsConstructor
@Component
public class JwtProvider implements TokenUseCase {

    private final UserDirectory userDirectory;
    private final RefreshTokenRepository refreshTokenRepository;
    private final WithdrawnUserRepository withdrawnUserRepository;
    private final TokenProperties tokenProperties;

    public static final String AUTHORIZATION_HEADER = "Authorization";
    public static final String REFRESH_TOKEN_HEADER = "RefreshToken";
    public static final String BEARER_PREFIX = "Bearer ";
    public static final String AUTHORITIES_KEY = "authority";
    public static final String REFRESH_TOKEN_SUBJECT = "RefreshToken";
    public static final String LOGIN_ID_KEY = "login";

    private Key key;

    @PostConstruct
    protected void init() {
        byte[] keyBytes = Decoders.BASE64.decode(tokenProperties.getSecretKey());
        this.key = Keys.hmacShaKeyFor(keyBytes);
    }

    @Override
    public TokenInfo generateToken(AuthUser user) {
        String newAccessToken = generateAccessToken(user);
        String loginId = UUID.randomUUID().toString();
        String newRefreshToken = generateRefreshToken(loginId);

        RefreshToken refreshToken = RefreshToken.create(loginId, user.id(), newRefreshToken);

        refreshTokenRepository.save(refreshToken);

        return TokenInfo.create(newAccessToken, newRefreshToken);
    }


    public TokenInfo reissueToken(String refreshToken) {
        validateToken(refreshToken);

        RefreshToken login = findLogin(refreshToken)
                .orElseThrow(() -> new BaseException(ResultCode.JWT_INVALID));

        AuthUser user = userDirectory.findById(login.getUserId())
                .orElseThrow(() -> new BaseException(ResultCode.USER_NOT_FOUND));

        String loginId = login.getLoginId();
        String current = refreshTokenRepository.rotate(loginId, refreshToken, generateRefreshToken(loginId))
                .orElseThrow(() -> {
                    log.warn("이미 바뀐 리프레시 토큰이 다시 와서 로그인을 끝냈다. userId={}", user.id());
                    return new BaseException(ResultCode.JWT_INVALID);
                });

        return TokenInfo.create(generateAccessToken(user), current);
    }

    private Optional<RefreshToken> findLogin(String refreshToken) {
        Claims claims = parseClaims(refreshToken);
        // 로그인 번호를 담기 전에 발급한 토큰은 제 jti 가 로그인 번호가 된다.
        String loginId = Optional.ofNullable(claims.get(LOGIN_ID_KEY, String.class)).orElse(claims.getId());

        if (loginId == null) {
            return Optional.empty();
        }

        return refreshTokenRepository.findByLoginId(loginId).or(() -> {
            refreshTokenRepository.adoptLegacy(loginId, refreshToken);
            return refreshTokenRepository.findByLoginId(loginId);
        });
    }

    @Override
    public Authentication getAuthentication(String accessToken) {
        validateToken(accessToken);
        Claims claims = parseClaims(accessToken);

        if (claims.get(AUTHORITIES_KEY) == null) {
            throw new BaseException(ResultCode.JWT_INVALID);
        }

        String role = String.valueOf(claims.get(AUTHORITIES_KEY));
        Long userId = parseUserId(claims.getSubject());
        if (withdrawnUserRepository.exists(userId)) {
            throw new BaseException(ResultCode.USER_WITHDRAWN);
        }

        return new UsernamePasswordAuthenticationToken(
                userId,
                null,
                Collections.singletonList(new SimpleGrantedAuthority(role))
        );
    }

    @Override
    public void revokeAllOf(Long userId) {
        refreshTokenRepository.deleteAllByUserId(userId);
        withdrawnUserRepository.save(userId);
    }

    public void discardRefreshToken(Long userId, String refreshToken) {
        try {
            findLogin(refreshToken)
                    .filter(stored -> stored.belongsTo(userId))
                    .ifPresent(refreshTokenRepository::delete);
        } catch (BaseException e) {
            log.debug("만료됐거나 읽을 수 없는 토큰이라 끝낼 로그인이 없다.");
        }
    }

    @Override
    public boolean validateToken(String token) {
        try {
            Jwts.parserBuilder().setSigningKey(key).build().parseClaimsJws(token);
            return true;
        } catch (ExpiredJwtException e) {
            throw new BaseException(ResultCode.JWT_EXPIRED);
        } catch (UnsupportedJwtException e) {
            throw new BaseException(ResultCode.JWT_UNSUPPORTED);
        } catch (io.jsonwebtoken.security.SecurityException | MalformedJwtException e) {
            throw new BaseException(ResultCode.JWT_INVALID_SIGN);
        } catch (IllegalArgumentException e) {
            throw new BaseException(ResultCode.JWT_INVALID);
        } catch (Exception e) {
            throw new BaseException(ResultCode.JWT_PROCESS_ERROR);
        }
    }

    @Override
    public Optional<String> extractAccessToken(HttpServletRequest request) {
        String bearerToken = request.getHeader(AUTHORIZATION_HEADER);
        return StringUtils.hasText(bearerToken) && bearerToken.startsWith(BEARER_PREFIX) ?
                Optional.of(bearerToken.substring(BEARER_PREFIX.length())) :
                Optional.empty();
    }

    public Optional<String> extractRefreshToken(HttpServletRequest request) {
        String bearerToken = request.getHeader(REFRESH_TOKEN_HEADER);
        return StringUtils.hasText(bearerToken) && bearerToken.startsWith(BEARER_PREFIX) ?
                Optional.of(bearerToken.substring(BEARER_PREFIX.length())) :
                Optional.empty();
    }

    private Claims parseClaims(String token) {
        try {
            return Jwts.parserBuilder()
                    .setSigningKey(key)
                    .build()
                    .parseClaimsJws(token)
                    .getBody();
        } catch (JwtException e) {
            throw new BaseException(ResultCode.JWT_INVALID);
        }
    }

    private Long parseUserId(String subject) {
        try {
            return Long.valueOf(subject);
        } catch (NumberFormatException e) {
            throw new BaseException(ResultCode.JWT_INVALID);
        }
    }

    private String generateAccessToken(AuthUser user) {
        if (user.id() == null) {
            throw new BaseException(ResultCode.JWT_PROCESS_ERROR, "토큰 주체가 될 사용자 식별자가 없습니다.");
        }

        return Jwts.builder()
                .setSubject(String.valueOf(user.id()))
                .claim(AUTHORITIES_KEY, user.role())
                .claim("name", user.name())
                .setExpiration(Date.from(Instant.now().plusMillis(tokenProperties.getAccessTokenExpiry())))
                .signWith(key, SignatureAlgorithm.HS256)
                .compact();
    }

    /**
     * jti 가 없으면 payload 가 {고정 subject, 만료초} 뿐이라 같은 초에 만든 토큰이 서로 같아진다.
     * 그러면 쓴 토큰을 지워도 새 토큰이 같은 값이라 회전이 되지 않고,
     * 다른 사용자가 같은 초에 로그인하면 Redis 에서 서로의 항목을 덮어쓴다.
     */
    private String generateRefreshToken(String loginId) {
        return Jwts.builder()
                .setId(UUID.randomUUID().toString())
                .setSubject(REFRESH_TOKEN_SUBJECT)
                .claim(LOGIN_ID_KEY, loginId)
                .setExpiration(Date.from(Instant.now().plusMillis(tokenProperties.getRefreshTokenExpiry())))
                .signWith(key, SignatureAlgorithm.HS256)
                .compact();
    }


}

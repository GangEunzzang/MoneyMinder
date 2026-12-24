package com.moneyminder.domain.account.auth.adapter.out.jwt;

import com.moneyminder.domain.account.auth.application.port.out.TokenCodec;
import com.moneyminder.domain.account.auth.domain.AuthUser;
import com.moneyminder.domain.account.auth.domain.AuthenticatedUser;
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
import io.jsonwebtoken.security.SecurityException;
import java.security.Key;
import java.time.Instant;
import java.util.Date;
import java.util.Optional;
import java.util.UUID;
import org.springframework.stereotype.Component;

@Component
public class JwtTokenCodec implements TokenCodec {

    public static final String AUTHORITIES_KEY = "authority";
    public static final String REFRESH_TOKEN_SUBJECT = "RefreshToken";
    public static final String LOGIN_ID_KEY = "login";

    private static final String NAME_KEY = "name";

    private final TokenProperties tokenProperties;
    private final Key key;

    public JwtTokenCodec(TokenProperties tokenProperties) {
        this.tokenProperties = tokenProperties;
        this.key = Keys.hmacShaKeyFor(Decoders.BASE64.decode(tokenProperties.getSecretKey()));
    }

    @Override
    public String issueAccess(AuthUser user) {
        if (user.id() == null) {
            throw new BaseException(ResultCode.JWT_PROCESS_ERROR, "토큰 주체가 될 사용자 식별자가 없습니다.");
        }

        return Jwts.builder()
                .setSubject(String.valueOf(user.id()))
                .claim(AUTHORITIES_KEY, user.role())
                .claim(NAME_KEY, user.name())
                .setExpiration(expiresAfter(tokenProperties.getAccessTokenExpiry()))
                .signWith(key, SignatureAlgorithm.HS256)
                .compact();
    }

    /**
     * jti 가 없으면 payload 가 {고정 subject, 만료초} 뿐이라 같은 초에 만든 토큰이 서로 같아진다.
     * 그러면 쓴 토큰을 지워도 새 토큰이 같은 값이라 회전이 되지 않는다.
     */
    @Override
    public String issueRefresh(String loginId) {
        return Jwts.builder()
                .setId(UUID.randomUUID().toString())
                .setSubject(REFRESH_TOKEN_SUBJECT)
                .claim(LOGIN_ID_KEY, loginId)
                .setExpiration(expiresAfter(tokenProperties.getRefreshTokenExpiry()))
                .signWith(key, SignatureAlgorithm.HS256)
                .compact();
    }

    @Override
    public AuthenticatedUser readAccess(String accessToken) {
        Claims claims = parse(accessToken);
        Object role = claims.get(AUTHORITIES_KEY);
        if (role == null) {
            throw new BaseException(ResultCode.JWT_INVALID);
        }

        return new AuthenticatedUser(userIdOf(claims.getSubject()), String.valueOf(role));
    }

    @Override
    public Optional<String> readLoginId(String refreshToken) {
        Claims claims = parse(refreshToken);

        // 로그인 번호를 담기 전에 발급한 토큰은 제 jti 가 로그인 번호가 된다.
        return Optional.ofNullable(claims.get(LOGIN_ID_KEY, String.class))
                .or(() -> Optional.ofNullable(claims.getId()));
    }

    private Claims parse(String token) {
        try {
            return Jwts.parserBuilder().setSigningKey(key).build().parseClaimsJws(token).getBody();
        } catch (ExpiredJwtException e) {
            throw new BaseException(ResultCode.JWT_EXPIRED);
        } catch (UnsupportedJwtException e) {
            throw new BaseException(ResultCode.JWT_UNSUPPORTED);
        } catch (SecurityException | MalformedJwtException e) {
            throw new BaseException(ResultCode.JWT_INVALID_SIGN);
        } catch (JwtException | IllegalArgumentException e) {
            throw new BaseException(ResultCode.JWT_INVALID);
        }
    }

    private Long userIdOf(String subject) {
        try {
            return Long.valueOf(subject);
        } catch (NumberFormatException e) {
            throw new BaseException(ResultCode.JWT_INVALID);
        }
    }

    private static Date expiresAfter(long millis) {
        return Date.from(Instant.now().plusMillis(millis));
    }
}

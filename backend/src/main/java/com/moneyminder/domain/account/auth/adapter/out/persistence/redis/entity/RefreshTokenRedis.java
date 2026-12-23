package com.moneyminder.domain.account.auth.adapter.out.persistence.redis.entity;

import com.moneyminder.domain.account.auth.domain.RefreshToken;
import java.util.concurrent.TimeUnit;
import lombok.AccessLevel;
import lombok.Builder;
import lombok.Getter;
import lombok.NoArgsConstructor;
import org.springframework.data.annotation.Id;
import org.springframework.data.redis.core.RedisHash;
import org.springframework.data.redis.core.TimeToLive;
import org.springframework.data.redis.core.index.Indexed;

/**
 * 직전 토큰은 previousToken 칸에 담는다. 이 칸과 currentToken 은 RefreshTokenRepositoryImpl 의 스크립트가 함께 바꾼다.
 */
@Getter
@NoArgsConstructor(access = AccessLevel.PROTECTED)
@RedisHash(RefreshTokenRedis.KEYSPACE)
public class RefreshTokenRedis {

    public static final String KEYSPACE = "RefreshLogin";

    @Id
    private String loginId;

    @Indexed
    private Long userId;

    private String currentToken;

    @TimeToLive(unit = TimeUnit.MILLISECONDS)
    private Long timeToLive;

    @Builder
    private RefreshTokenRedis(String loginId, Long userId, String currentToken, Long timeToLive) {
        this.loginId = loginId;
        this.userId = userId;
        this.currentToken = currentToken;
        this.timeToLive = timeToLive;
    }

    public static RefreshTokenRedis from(RefreshToken refreshToken, long timeToLiveMillis) {
        return RefreshTokenRedis.builder()
                .loginId(refreshToken.getLoginId())
                .userId(refreshToken.getUserId())
                .currentToken(refreshToken.getTokenValue())
                .timeToLive(timeToLiveMillis)
                .build();
    }

    public RefreshToken toDomain() {
        return RefreshToken.create(loginId, userId, currentToken);
    }

}

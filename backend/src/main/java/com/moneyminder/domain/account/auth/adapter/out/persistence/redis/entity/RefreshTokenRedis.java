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

@Getter
@NoArgsConstructor(access = AccessLevel.PROTECTED)
@RedisHash("RefreshToken")
public class RefreshTokenRedis {

    @Id
    private String tokenValue;

    @Indexed
    private Long userId;

    @TimeToLive(unit = TimeUnit.MILLISECONDS)
    private Long timeToLive;

    @Builder
    private RefreshTokenRedis(String tokenValue, Long userId, Long timeToLive) {
        this.tokenValue = tokenValue;
        this.userId = userId;
        this.timeToLive = timeToLive;
    }

    public static RefreshTokenRedis from(RefreshToken refreshToken, long timeToLiveMillis) {
        return RefreshTokenRedis.builder()
                .userId(refreshToken.getUserId())
                .tokenValue(refreshToken.getTokenValue())
                .timeToLive(timeToLiveMillis)
                .build();
    }

    public RefreshToken toDomain() {
        return RefreshToken.builder()
                .tokenValue(tokenValue)
                .userId(userId)
                .build();
    }

}

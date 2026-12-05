package com.moneyminder.domain.auth.adapter.out.persistence.redis.entity;

import com.moneyminder.domain.auth.domain.RefreshToken;
import lombok.AccessLevel;
import lombok.Builder;
import lombok.Getter;
import lombok.NoArgsConstructor;
import org.springframework.data.annotation.Id;
import org.springframework.data.redis.core.RedisHash;

@Getter
@NoArgsConstructor(access = AccessLevel.PROTECTED)
@RedisHash(value = "RefreshToken", timeToLive = 60 * 60 * 24 * 14)
public class RefreshTokenRedis {

    @Id
    private String tokenValue;

    private Long userId;


    @Builder
    private RefreshTokenRedis(String tokenValue, Long userId) {
        this.tokenValue = tokenValue;
        this.userId = userId;
    }

    public static RefreshTokenRedis from(RefreshToken refreshToken) {
        return RefreshTokenRedis.builder()
                .userId(refreshToken.getUserId())
                .tokenValue(refreshToken.getTokenValue())
                .build();
    }

    public RefreshToken toDomain() {
        return RefreshToken.builder()
                .tokenValue(tokenValue)
                .userId(userId)
                .build();
    }

}

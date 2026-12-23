package com.moneyminder.domain.account.auth.domain;

import lombok.Builder;
import lombok.Getter;
import org.springframework.util.Assert;

/**
 * 로그인 하나의 리프레시 토큰. 재발급해도 loginId 는 그대로다.
 */
@Getter
public class RefreshToken {

    private final String loginId;
    private final Long userId;
    private final String tokenValue;

    @Builder
    private RefreshToken(String loginId, Long userId, String tokenValue) {
        Assert.hasText(loginId, "loginId must not be empty");
        Assert.notNull(userId, "userId must not be null");
        Assert.hasText(tokenValue, "tokenValue must not be empty");

        this.loginId = loginId;
        this.userId = userId;
        this.tokenValue = tokenValue;
    }

    public static RefreshToken create(String loginId, Long userId, String tokenValue) {
        return RefreshToken.builder()
                .loginId(loginId)
                .userId(userId)
                .tokenValue(tokenValue)
                .build();
    }

    public boolean matches(String tokenValue) {
        return this.tokenValue.equals(tokenValue);
    }

    public boolean belongsTo(Long userId) {
        return this.userId.equals(userId);
    }
}

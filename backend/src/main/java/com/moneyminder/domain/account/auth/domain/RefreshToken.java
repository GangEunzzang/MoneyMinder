package com.moneyminder.domain.account.auth.domain;

import lombok.Builder;
import lombok.Getter;
import org.springframework.util.Assert;

@Getter
public class RefreshToken {

    private final Long userId;
    private String tokenValue;

    @Builder
    private RefreshToken(Long userId, String tokenValue) {
        Assert.notNull(userId, "userId must not be null");
        Assert.hasText(tokenValue, "tokenValue must not be empty");

        this.userId = userId;
        this.tokenValue = tokenValue;
    }

    public static RefreshToken create(Long userId, String tokenValue) {
        return RefreshToken.builder()
                .userId(userId)
                .tokenValue(tokenValue)
                .build();
    }

    public void rotate(String tokenValue) {
        Assert.hasText(tokenValue, "tokenValue must not be empty");

        this.tokenValue = tokenValue;
    }

    public boolean matches(String tokenValue) {
        return this.tokenValue.equals(tokenValue);
    }

    public boolean belongsTo(Long userId) {
        return this.userId.equals(userId);
    }
}

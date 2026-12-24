package com.moneyminder.domain.account.auth.domain;

import org.springframework.util.Assert;

public record AuthenticatedUser(
        Long userId,
        String role
) {

    public AuthenticatedUser {
        Assert.notNull(userId, "userId must not be null");
        Assert.hasText(role, "role must not be empty");
    }
}

package com.moneyminder.domain.account.user.domain.event;

public record UserRegistered(
        String email,
        String name
) {
}

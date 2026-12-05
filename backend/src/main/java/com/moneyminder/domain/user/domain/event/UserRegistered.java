package com.moneyminder.domain.user.domain.event;

public record UserRegistered(
        String email,
        String name
) {
}

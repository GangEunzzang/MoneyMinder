package com.moneyminder.domain.auth.domain;

public record AuthUser(
        Long id,
        String email,
        String name,
        String role
) {

}

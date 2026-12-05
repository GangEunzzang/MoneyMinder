package com.moneyminder.domain.auth.domain;

public record AuthUser(
        Long id,
        String email,
        String name,
        String role
) {

    public static final String DEFAULT_ROLE = "ROLE_USER";

    public static AuthUser social(String email, String name) {
        return new AuthUser(null, email, name, DEFAULT_ROLE);
    }
}

package com.moneyminder.domain.account.auth.domain;

public record AuthUser(
        Long id,
        String email,
        String name,
        String role
) {

}

package com.moneyminder.domain.account.user.application.port.in.dto.response;

import com.moneyminder.domain.account.user.domain.User;

public record UserResult(
        Long id,
        String email,
        String name,
        String role
) {

    public static UserResult from(User user) {
        return new UserResult(user.getId(), user.getEmail(), user.getName(), user.getUserRole().getKey());
    }
}

package com.moneyminder.domain.user.application.port.in.dto.response;

import com.moneyminder.domain.user.domain.User;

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

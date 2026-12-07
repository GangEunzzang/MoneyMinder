package com.moneyminder.domain.account.user.application.port.in.dto.response;

import com.moneyminder.domain.account.user.domain.User;

public record UserProfile(
        String name,
        String email,
        String loginType
) {

    public static UserProfile from(User user) {
        return new UserProfile(user.getName(), user.getEmail(), user.getSocialType().name());
    }
}

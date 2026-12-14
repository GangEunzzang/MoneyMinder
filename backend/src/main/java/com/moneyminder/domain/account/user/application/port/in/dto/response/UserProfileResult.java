package com.moneyminder.domain.account.user.application.port.in.dto.response;

import com.moneyminder.domain.account.user.domain.User;

public record UserProfileResult(
        Long userId,
        String nickname,
        boolean guest
) {

    public static UserProfileResult from(User user) {
        return new UserProfileResult(user.getId(), user.getNickname(), user.isDeviceAccount());
    }
}

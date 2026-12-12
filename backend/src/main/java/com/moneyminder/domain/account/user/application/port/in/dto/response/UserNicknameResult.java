package com.moneyminder.domain.account.user.application.port.in.dto.response;

import com.moneyminder.domain.account.user.domain.User;

public record UserNicknameResult(
        Long userId,
        String nickname
) {

    public static UserNicknameResult from(User user) {
        return new UserNicknameResult(user.getId(), user.getNickname());
    }
}

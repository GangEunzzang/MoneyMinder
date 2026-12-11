package com.moneyminder.domain.account.user.adapter.in.web.dto;

import com.moneyminder.domain.account.user.application.port.in.dto.request.UserServiceNicknameReq;
import com.moneyminder.domain.account.user.domain.User;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;

public record UserNicknameReq(

        @NotBlank
        @Size(max = User.MAX_NICKNAME_LENGTH)
        String nickname
) {

    public UserServiceNicknameReq toService(Long userId) {
        return UserServiceNicknameReq.builder()
                .userId(userId)
                .nickname(nickname)
                .build();
    }
}

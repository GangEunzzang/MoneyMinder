package com.moneyminder.domain.account.user.application.port.in.dto.request;

import lombok.Builder;

@Builder
public record UserServiceNicknameReq(
        Long userId,
        String nickname
) {

}

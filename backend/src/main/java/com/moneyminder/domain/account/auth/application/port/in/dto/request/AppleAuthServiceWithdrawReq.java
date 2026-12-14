package com.moneyminder.domain.account.auth.application.port.in.dto.request;

import lombok.Builder;

@Builder
public record AppleAuthServiceWithdrawReq(
        Long userId
) {

}

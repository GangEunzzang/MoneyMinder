package com.moneyminder.domain.invest.profile.application.port.in.dto.request;

import lombok.Builder;

@Builder
public record InvestProfileServiceWithdrawReq(
        Long userId
) {

}

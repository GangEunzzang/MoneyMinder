package com.moneyminder.domain.invest.plan.application.port.in.dto.request;

import lombok.Builder;

@Builder
public record SavingsPlanServiceWithdrawReq(
        Long userId
) {

}

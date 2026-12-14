package com.moneyminder.domain.ledger.recurring.application.port.in.dto.request;

import lombok.Builder;

@Builder
public record RecurringServiceWithdrawReq(
        Long userId
) {

}

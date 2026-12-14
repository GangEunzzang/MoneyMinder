package com.moneyminder.domain.ledger.budget.application.port.in.dto.request;

import lombok.Builder;

@Builder
public record BudgetServiceWithdrawReq(
        Long userId
) {

}

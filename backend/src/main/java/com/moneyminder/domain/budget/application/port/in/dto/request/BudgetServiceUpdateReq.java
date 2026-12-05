package com.moneyminder.domain.budget.application.port.in.dto.request;

import java.math.BigInteger;
import lombok.Builder;

@Builder
public record BudgetServiceUpdateReq(
        Long budgetId,
        Long userId,
        BigInteger amount
) {

}

package com.moneyminder.domain.ledger.budget.application.port.in.dto.request;

import com.moneyminder.domain.ledger.budget.domain.Budget;
import java.math.BigInteger;
import lombok.Builder;

@Builder
public record BudgetServiceCreateReq(
        Integer year,
        Integer month,
        Long userId,
        BigInteger amount,
        String categoryCode
) {

    public Budget toDomain() {
        return Budget.builder()
                .year(year)
                .month(month)
                .userId(userId)
                .amount(amount)
                .categoryCode(categoryCode)
                .build();
    }
}

package com.moneyminder.domain.sharing.budget.application.port.in.dto.response;

import com.moneyminder.domain.sharing.budget.domain.BudgetStatus;
import java.math.BigInteger;
import lombok.Builder;

@Builder
public record BudgetStatusRes(
        BigInteger amount,
        BigInteger spent,
        BigInteger remaining,
        Integer percentUsed,
        int daysLeft
) {

    public static BudgetStatusRes from(BudgetStatus status) {
        return BudgetStatusRes.builder()
                .amount(status.amount())
                .spent(status.spent())
                .remaining(status.remaining())
                .percentUsed(status.percentUsed())
                .daysLeft(status.daysLeft())
                .build();
    }
}

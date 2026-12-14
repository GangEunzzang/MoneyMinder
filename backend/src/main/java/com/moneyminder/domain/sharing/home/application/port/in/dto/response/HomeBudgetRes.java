package com.moneyminder.domain.sharing.home.application.port.in.dto.response;

import com.moneyminder.domain.sharing.home.application.port.out.HomeBudget;
import java.math.BigInteger;
import lombok.Builder;

@Builder
public record HomeBudgetRes(
        BigInteger amount,
        BigInteger spent,
        BigInteger remaining,
        Integer percentUsed,
        int daysLeft
) {

    public static HomeBudgetRes from(HomeBudget budget) {
        return HomeBudgetRes.builder()
                .amount(budget.amount())
                .spent(budget.spent())
                .remaining(budget.remaining())
                .percentUsed(budget.percentUsed())
                .daysLeft(budget.daysLeft())
                .build();
    }
}

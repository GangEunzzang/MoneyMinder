package com.moneyminder.domain.sharing.budget.domain;

import java.math.BigInteger;
import java.time.LocalDate;
import java.time.YearMonth;
import java.util.Optional;
import lombok.Builder;

@Builder
public record BudgetStatus(
        BigInteger amount,
        BigInteger spent,
        BigInteger remaining,
        Integer percentUsed,
        int daysLeft
) {

    public static BudgetStatus of(Optional<GroupBudget> budget, BigInteger spent, YearMonth month,
            LocalDate today) {
        return BudgetStatus.builder()
                .amount(budget.map(GroupBudget::getAmount).orElse(null))
                .spent(spent)
                .remaining(budget.map(found -> found.remainingAfter(spent)).orElse(null))
                .percentUsed(budget.map(found -> found.percentUsedBy(spent)).orElse(null))
                .daysLeft(daysLeft(month, today))
                .build();
    }

    // 오늘도 쓸 수 있는 날이라 남은 날에 넣는다
    static int daysLeft(YearMonth month, LocalDate today) {
        YearMonth current = YearMonth.from(today);
        if (month.isBefore(current)) {
            return 0;
        }
        if (month.isAfter(current)) {
            return month.lengthOfMonth();
        }

        return month.lengthOfMonth() - today.getDayOfMonth() + 1;
    }
}

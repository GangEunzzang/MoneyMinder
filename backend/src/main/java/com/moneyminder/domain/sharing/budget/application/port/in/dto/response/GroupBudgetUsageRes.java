package com.moneyminder.domain.sharing.budget.application.port.in.dto.response;

import com.moneyminder.domain.sharing.budget.application.port.out.BudgetGroup;
import com.moneyminder.domain.sharing.budget.domain.BudgetStatus;
import com.moneyminder.domain.sharing.budget.domain.MonthSpending;
import java.math.BigInteger;
import java.time.YearMonth;
import java.util.List;
import lombok.Builder;

@Builder
public record GroupBudgetUsageRes(
        Long groupId,
        int year,
        int month,
        String myRole,
        BudgetStatusRes budget,
        int expenseCount,
        BigInteger sharedIncome,
        List<CategoryUsageRes> categories
) {

    public static GroupBudgetUsageRes of(BudgetGroup group, YearMonth month, BudgetStatus status,
            MonthSpending spending) {
        return GroupBudgetUsageRes.builder()
                .groupId(group.groupId())
                .year(month.getYear())
                .month(month.getMonthValue())
                .myRole(group.myRole())
                .budget(BudgetStatusRes.from(status))
                .expenseCount(spending.expenseCount())
                .sharedIncome(spending.income())
                .categories(spending.categoryUsages().stream().map(CategoryUsageRes::from).toList())
                .build();
    }
}

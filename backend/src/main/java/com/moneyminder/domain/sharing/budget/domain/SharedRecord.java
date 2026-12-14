package com.moneyminder.domain.sharing.budget.domain;

import java.math.BigInteger;
import java.time.LocalDate;
import lombok.Builder;

@Builder
public record SharedRecord(
        Long accountId,
        BigInteger amount,
        LocalDate transactionDate,
        String categoryCode,
        String categoryName,
        String categoryType,
        boolean defaultCategory,
        String merchant,
        Long sharerUserId,
        String sharerName
) {

    private static final String EXPENSE = "EXPENSE";
    private static final String INCOME = "INCOME";

    public boolean isExpense() {
        return EXPENSE.equals(categoryType);
    }

    public boolean isIncome() {
        return INCOME.equals(categoryType);
    }
}

package com.moneyminder.domain.sharing.budget.domain;

import java.math.BigInteger;
import lombok.Builder;

@Builder
public record SharedRecord(
        BigInteger amount,
        String categoryCode,
        String categoryName,
        String categoryType,
        boolean defaultCategory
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

package com.moneyminder.domain.budget.domain;

public record BudgetCategory(
        String categoryCode,
        String categoryName,
        String categoryType
) {
}

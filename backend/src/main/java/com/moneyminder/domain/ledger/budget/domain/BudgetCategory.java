package com.moneyminder.domain.ledger.budget.domain;

public record BudgetCategory(
        String categoryCode,
        String categoryName,
        String categoryType
) {
}

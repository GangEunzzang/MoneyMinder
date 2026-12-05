package com.moneyminder.domain.budget.domain;

public record BudgetCategory(
        String categoryCode,
        String categoryName,
        String categoryType
) {

    public static BudgetCategory unclassified() {
        return new BudgetCategory("DEFAULT_CODE", "기본 카테고리", "ETC");
    }
}

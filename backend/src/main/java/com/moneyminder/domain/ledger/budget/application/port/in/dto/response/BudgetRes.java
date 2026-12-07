package com.moneyminder.domain.ledger.budget.application.port.in.dto.response;

import com.moneyminder.domain.ledger.budget.domain.Budget;
import com.moneyminder.domain.ledger.budget.domain.BudgetCategory;
import java.math.BigInteger;
import lombok.Builder;

public record BudgetRes(
        Long budgetId,
        Integer year,
        Integer month,
        BigInteger amount,
        String categoryCode,
        String categoryName,
        String categoryType
) {

    @Builder
    public BudgetRes {
    }

    /** 총액 예산은 카테고리가 없다. 기본 카테고리로 채우면 그 달 한도가 "기타" 예산처럼 보인다. */
    public static BudgetRes withoutCategory(Budget budget) {
        return BudgetRes.builder()
                .budgetId(budget.getId())
                .year(budget.getYear())
                .month(budget.getMonth())
                .amount(budget.getAmount())
                .build();
    }

    public static BudgetRes from(Budget budget, BudgetCategory category) {
        return BudgetRes.builder()
                .budgetId(budget.getId())
                .year(budget.getYear())
                .month(budget.getMonth())
                .amount(budget.getAmount())
                .categoryCode(category.categoryCode())
                .categoryName(category.categoryName())
                .categoryType(category.categoryType())
                .build();
    }
}

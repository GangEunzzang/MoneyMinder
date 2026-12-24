package com.moneyminder.domain.ledger.accountbook.application.port.in.dto.response;

import com.moneyminder.domain.ledger.accountbook.domain.AccountBookCategory;
import com.moneyminder.domain.ledger.accountbook.domain.type.TransactionType;
import java.math.BigInteger;
import lombok.Builder;

@Builder
public record AccountBookCategorySummaryRes(
        String categoryName,
        String categoryCode,
        TransactionType transactionType,
        BigInteger totalSpentAmount
) {

    public static AccountBookCategorySummaryRes from(AccountBookCategory category, BigInteger totalSpentAmount) {
        return AccountBookCategorySummaryRes.builder()
                .categoryName(category.categoryName())
                .categoryCode(category.categoryCode())
                .transactionType(category.transactionType())
                .totalSpentAmount(totalSpentAmount)
                .build();
    }
}

package com.moneyminder.domain.sharing.home.application.port.out;

import java.math.BigInteger;
import java.time.LocalDate;
import lombok.Builder;

@Builder
public record HomeRecord(
        Long accountId,
        BigInteger amount,
        LocalDate transactionDate,
        String categoryCode,
        String categoryName,
        String categoryType,
        String merchant,
        Long sharerUserId,
        String sharerName
) {

    private static final String EXPENSE = "EXPENSE";

    public boolean isExpense() {
        return EXPENSE.equals(categoryType);
    }
}

package com.moneyminder.domain.sharing.share.application.port.out;

import java.math.BigInteger;
import java.time.LocalDate;
import java.time.YearMonth;
import lombok.Builder;

@Builder
public record SharedRecordView(
        Long accountId,
        BigInteger amount,
        LocalDate transactionDate,
        String merchant,
        String categoryCode,
        String categoryName,
        String categoryType,
        boolean defaultCategory
) {

    private static final String EXPENSE = "EXPENSE";

    public boolean isExpense() {
        return EXPENSE.equals(categoryType);
    }

    public boolean isIn(YearMonth month) {
        return YearMonth.from(transactionDate).equals(month);
    }
}

package com.moneyminder.domain.accountbook.domain;

import com.moneyminder.domain.accountbook.domain.type.TransactionType;
import java.math.BigInteger;
import java.time.LocalDate;

public record AmountByDate(
        LocalDate transactionDate,
        TransactionType transactionType,
        BigInteger total
) {
}

package com.moneyminder.domain.ledger.accountbook.domain;

import com.moneyminder.domain.ledger.accountbook.domain.type.TransactionType;
import java.math.BigInteger;
import java.time.LocalDate;

public record AmountByDate(
        LocalDate transactionDate,
        TransactionType transactionType,
        BigInteger total
) {
}

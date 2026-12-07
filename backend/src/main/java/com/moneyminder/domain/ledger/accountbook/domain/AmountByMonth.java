package com.moneyminder.domain.ledger.accountbook.domain;

import com.moneyminder.domain.ledger.accountbook.domain.type.TransactionType;
import java.math.BigInteger;

public record AmountByMonth(
        Integer month,
        TransactionType transactionType,
        BigInteger total
) {
}

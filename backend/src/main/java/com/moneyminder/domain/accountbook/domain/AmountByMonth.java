package com.moneyminder.domain.accountbook.domain;

import com.moneyminder.domain.accountbook.domain.type.TransactionType;
import java.math.BigInteger;

public record AmountByMonth(
        Integer month,
        TransactionType transactionType,
        BigInteger total
) {
}

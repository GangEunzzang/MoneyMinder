package com.moneyminder.domain.ledger.accountbook.domain;

import com.moneyminder.domain.ledger.accountbook.domain.type.TransactionType;
import java.math.BigInteger;
import java.time.LocalDate;
import lombok.Builder;

@Builder
public record AccountBookChange(
        String categoryCode,
        TransactionType transactionType,
        BigInteger amount,
        LocalDate transactionDate,
        String memo,
        Long paymentMethodId,
        String merchant
) {

}

package com.moneyminder.domain.ledger.accountbook.application.port.in.dto.request;

import com.moneyminder.domain.ledger.accountbook.domain.AccountBook;
import com.moneyminder.domain.ledger.accountbook.domain.type.TransactionType;
import java.math.BigInteger;
import java.time.LocalDate;
import lombok.Builder;

@Builder
public record AccountBookServiceAutoRecordReq(
        Long userId,
        String categoryCode,
        BigInteger amount,
        LocalDate transactionDate,
        String merchant,
        Long paymentMethodId,
        String occurrenceKey
) {

    public AccountBook toDomain(TransactionType transactionType) {
        return AccountBook.autoRecordOf(userId, categoryCode, transactionType, amount, transactionDate, merchant,
                paymentMethodId, occurrenceKey);
    }
}

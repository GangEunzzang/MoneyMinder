package com.moneyminder.domain.accountbook.application.port.in.dto.request;

import com.moneyminder.domain.accountbook.domain.AccountBook;
import com.moneyminder.domain.accountbook.domain.type.TransactionType;
import java.math.BigInteger;
import java.time.LocalDate;

public record AccountBookServiceAutoRecordReq(
        String userEmail,
        String categoryCode,
        BigInteger amount,
        LocalDate transactionDate,
        String merchant,
        Long paymentMethodId
) {

    public AccountBook toDomain(TransactionType transactionType) {
        return AccountBook.autoRecordOf(userEmail, categoryCode, transactionType, amount, transactionDate, merchant,
                paymentMethodId);
    }
}

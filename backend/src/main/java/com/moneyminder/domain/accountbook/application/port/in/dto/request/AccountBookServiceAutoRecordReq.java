package com.moneyminder.domain.accountbook.application.port.in.dto.request;

import com.moneyminder.domain.accountbook.domain.AccountBook;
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

    public AccountBook toDomain() {
        return AccountBook.autoRecordOf(userEmail, categoryCode, amount, transactionDate, merchant, paymentMethodId);
    }
}

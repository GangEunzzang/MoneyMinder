package com.moneyminder.domain.accountbook.application.port.in.dto.request;

import com.moneyminder.domain.accountbook.domain.AccountBook;
import com.moneyminder.domain.accountbook.domain.type.TransactionType;
import java.math.BigInteger;
import java.time.LocalDate;
import lombok.Builder;

@Builder
public record AccountBookServiceCreateReq(

        BigInteger amount,

        String categoryCode,

        String memo,

        LocalDate transactionDate,

        String userEmail,

        Long paymentMethodId,

        String merchant
) {

    public AccountBook toDomain(TransactionType transactionType) {
        return AccountBook.builder()
                .categoryCode(categoryCode)
                .transactionType(transactionType)
                .userEmail(userEmail)
                .amount(amount)
                .transactionDate(transactionDate)
                .memo(memo)
                .paymentMethodId(paymentMethodId)
                .merchant(merchant)
                .build();
    }

}

package com.moneyminder.domain.ledger.accountbook.application.port.in.dto.request;

import com.moneyminder.domain.ledger.accountbook.domain.AccountBookChange;
import com.moneyminder.domain.ledger.accountbook.domain.type.TransactionType;
import java.math.BigInteger;
import java.time.LocalDate;
import lombok.Builder;
import lombok.With;

@Builder
public record AccountBookServiceUpdateReq(

        Long accountId,

        BigInteger amount,

        String categoryCode,

        LocalDate transactionDate,

        String memo,

        Long userId,

        @With Long paymentMethodId,

        String merchant
) {

    public AccountBookChange toChange(TransactionType transactionType) {
        return AccountBookChange.builder()
                .categoryCode(categoryCode)
                .transactionType(transactionType)
                .amount(amount)
                .transactionDate(transactionDate)
                .memo(memo)
                .paymentMethodId(paymentMethodId)
                .merchant(merchant)
                .build();
    }

}

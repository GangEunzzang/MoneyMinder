package com.moneyminder.domain.ledger.accountbook.application.port.in.dto.request;

import java.math.BigInteger;
import java.time.LocalDate;
import lombok.Builder;

@Builder
public record AccountBookServiceUpdateReq(

        Long accountId,

        BigInteger amount,

        String categoryCode,

        LocalDate transactionDate,

        String memo,

        Long userId,

        Long paymentMethodId,

        String merchant
) {

}

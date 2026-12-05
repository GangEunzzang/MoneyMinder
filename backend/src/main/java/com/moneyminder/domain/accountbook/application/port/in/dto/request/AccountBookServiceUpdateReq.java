package com.moneyminder.domain.accountbook.application.port.in.dto.request;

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

        String userEmail,

        Long paymentMethodId,

        String merchant
) {

}

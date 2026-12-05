package com.moneyminder.domain.accountbook.adapter.in.web.dto;

import com.moneyminder.domain.accountbook.application.port.in.dto.request.AccountBookServiceCreateReq;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Positive;
import java.math.BigInteger;
import java.time.LocalDate;
import lombok.Builder;

@Builder
public record AccountBookCreateReq(

        @NotNull
        @Positive
        BigInteger amount,

        @NotNull
        String categoryCode,

        @NotNull
        LocalDate transactionDate,

        String memo,

        Long paymentMethodId,

        String merchant
) {

    public AccountBookServiceCreateReq toService(Long userId) {
        return AccountBookServiceCreateReq.builder()
                .amount(amount)
                .categoryCode(categoryCode)
                .transactionDate(transactionDate)
                .memo(memo)
                .paymentMethodId(paymentMethodId)
                .merchant(merchant)
                .userId(userId)
                .build();
    }

}

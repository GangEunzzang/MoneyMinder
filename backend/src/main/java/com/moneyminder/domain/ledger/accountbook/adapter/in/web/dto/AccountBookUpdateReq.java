package com.moneyminder.domain.ledger.accountbook.adapter.in.web.dto;

import com.moneyminder.domain.ledger.accountbook.application.port.in.dto.request.AccountBookServiceUpdateReq;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Positive;
import java.math.BigInteger;
import java.time.LocalDate;
import lombok.Builder;

@Builder
public record AccountBookUpdateReq(

        @NotNull
        @Positive
        BigInteger amount,

        @NotNull
        String categoryCode,

        @NotNull
        LocalDate transactionDate,

        @NotNull
        String memo,

        Long paymentMethodId,

        String merchant

) {

    public AccountBookServiceUpdateReq toService(Long accountId, Long userId) {
        return AccountBookServiceUpdateReq.builder()
                .accountId(accountId)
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

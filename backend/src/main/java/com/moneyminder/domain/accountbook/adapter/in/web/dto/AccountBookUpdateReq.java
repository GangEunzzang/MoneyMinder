package com.moneyminder.domain.accountbook.adapter.in.web.dto;

import com.moneyminder.domain.accountbook.application.port.in.dto.request.AccountBookServiceUpdateReq;
import jakarta.validation.constraints.NotNull;
import java.math.BigInteger;
import java.time.LocalDate;
import lombok.Builder;

@Builder
public record AccountBookUpdateReq(

        @NotNull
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

    public AccountBookServiceUpdateReq toService(Long accountId, String email) {
        return AccountBookServiceUpdateReq.builder()
                .accountId(accountId)
                .amount(amount)
                .categoryCode(categoryCode)
                .transactionDate(transactionDate)
                .memo(memo)
                .paymentMethodId(paymentMethodId)
                .merchant(merchant)
                .userEmail(email)
                .build();
    }

}

package com.moneyminder.domain.ledger.accountbook.adapter.in.web.dto;

import com.moneyminder.domain.ledger.accountbook.application.port.in.dto.request.AccountBookServiceCancelCaptureReq;
import jakarta.validation.constraints.Size;
import java.math.BigInteger;
import java.time.LocalDate;
import lombok.Builder;

@Builder
public record AccountBookCancelCaptureReq(

        @Size(max = 100)
        String captureKey,

        String merchant,

        BigInteger amount,

        LocalDate transactionDate,

        Long paymentMethodId
) {
    public AccountBookServiceCancelCaptureReq toService(Long userId) {
        return AccountBookServiceCancelCaptureReq.builder()
                .userId(userId)
                .captureKey(captureKey)
                .merchant(merchant)
                .amount(amount)
                .transactionDate(transactionDate)
                .paymentMethodId(paymentMethodId)
                .build();
    }
}

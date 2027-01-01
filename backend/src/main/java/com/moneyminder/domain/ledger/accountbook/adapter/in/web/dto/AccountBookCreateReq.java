package com.moneyminder.domain.ledger.accountbook.adapter.in.web.dto;

import com.moneyminder.domain.ledger.accountbook.application.port.in.dto.request.AccountBookServiceCreateReq;
import com.moneyminder.domain.ledger.accountbook.domain.type.RecordSource;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Positive;
import jakarta.validation.constraints.Size;
import java.math.BigInteger;
import java.time.LocalDate;
import java.time.LocalDateTime;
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

        String merchant,

        String source,

        @Size(max = 100)
        String captureKey,

        LocalDateTime occurredAt,

        Boolean needsReview
) {

    public AccountBookServiceCreateReq toService(Long userId) {
        return AccountBookServiceCreateReq.builder()
                .amount(amount)
                .categoryCode(categoryCode)
                .transactionDate(transactionDate)
                .memo(memo)
                .paymentMethodId(paymentMethodId)
                .merchant(merchant)
                .source(RecordSource.fromClient(source, captureKey))
                .captureKey(captureKey)
                .occurredAt(occurredAt)
                .needsReview(Boolean.TRUE.equals(needsReview))
                .userId(userId)
                .build();
    }

}

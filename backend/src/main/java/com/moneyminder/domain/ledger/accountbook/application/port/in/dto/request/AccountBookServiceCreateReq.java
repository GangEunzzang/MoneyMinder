package com.moneyminder.domain.ledger.accountbook.application.port.in.dto.request;

import com.moneyminder.domain.ledger.accountbook.domain.AccountBook;
import com.moneyminder.domain.ledger.accountbook.domain.type.RecordSource;
import com.moneyminder.domain.ledger.accountbook.domain.type.TransactionType;
import java.math.BigInteger;
import java.time.LocalDate;
import java.time.LocalDateTime;
import lombok.Builder;
import lombok.With;

@Builder
public record AccountBookServiceCreateReq(

        BigInteger amount,

        String categoryCode,

        String memo,

        LocalDate transactionDate,

        Long userId,

        @With Long paymentMethodId,

        String merchant,
        RecordSource source,
        String captureKey,
        LocalDateTime occurredAt,
        boolean needsReview
) {

    public AccountBook toDomain(TransactionType transactionType) {
        return AccountBook.builder()
                .categoryCode(categoryCode)
                .transactionType(transactionType)
                .userId(userId)
                .amount(amount)
                .transactionDate(transactionDate)
                .memo(memo)
                .paymentMethodId(paymentMethodId)
                .merchant(merchant)
                .autoRecorded(source == RecordSource.RECURRING)
                .source(source)
                .captureKey(captureKey)
                .occurredAt(occurredAt)
                .needsReview(needsReview)
                .build();
    }

}

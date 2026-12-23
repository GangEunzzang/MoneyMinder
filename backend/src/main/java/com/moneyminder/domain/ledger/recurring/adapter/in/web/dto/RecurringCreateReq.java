package com.moneyminder.domain.ledger.recurring.adapter.in.web.dto;

import com.moneyminder.domain.ledger.recurring.application.port.in.dto.request.RecurringServiceCreateReq;
import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Positive;
import java.math.BigInteger;
import java.time.YearMonth;
import lombok.Builder;

@Builder
public record RecurringCreateReq(

        @NotBlank
        String name,

        @NotNull
        @Positive
        BigInteger amount,

        @Min(1)
        @Max(31)
        int cycleDay,

        @NotBlank
        String categoryCode,

        Long paymentMethodId,

        boolean autoRecord,

        @Min(0)
        @Max(14)
        int remindBeforeDays,

        YearMonth lastRecordedMonth,

        YearMonth recordFrom
) {

    public RecurringServiceCreateReq toService(Long userId) {
        return RecurringServiceCreateReq.builder()
                .userId(userId)
                .name(name)
                .amount(amount)
                .cycleDay(cycleDay)
                .categoryCode(categoryCode)
                .paymentMethodId(paymentMethodId)
                .autoRecord(autoRecord)
                .remindBeforeDays(remindBeforeDays)
                .lastRecordedMonth(lastRecordedMonth)
                .recordFrom(recordFrom)
                .build();
    }
}

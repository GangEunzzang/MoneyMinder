package com.moneyminder.domain.ledger.recurring.adapter.in.web.dto;

import com.moneyminder.domain.ledger.recurring.application.port.in.dto.request.RecurringServicePatchReq;
import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Positive;
import java.math.BigInteger;
import java.time.YearMonth;
import lombok.Builder;

@Builder
public record RecurringPatchReq(

        @Pattern(regexp = "(?s).*\\S.*")
        String name,

        @Positive
        BigInteger amount,

        @Min(1)
        @Max(31)
        Integer cycleDay,

        @Pattern(regexp = "(?s).*\\S.*")
        String categoryCode,

        @Min(0)
        Long paymentMethodId,

        Boolean autoRecord,

        @Min(0)
        @Max(14)
        Integer remindBeforeDays,

        YearMonth lastRecordedMonth,

        YearMonth recordFrom
) {

    public RecurringServicePatchReq toService(Long recurringId, Long userId) {
        return RecurringServicePatchReq.builder()
                .recurringId(recurringId)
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

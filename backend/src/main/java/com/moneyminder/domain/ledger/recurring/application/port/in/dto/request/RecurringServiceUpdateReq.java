package com.moneyminder.domain.ledger.recurring.application.port.in.dto.request;

import com.moneyminder.domain.ledger.recurring.domain.RecurringChange;
import java.math.BigInteger;
import lombok.Builder;
import lombok.With;

@Builder
public record RecurringServiceUpdateReq(
        Long recurringId,
        Long userId,
        String name,
        BigInteger amount,
        int cycleDay,
        String categoryCode,
        @With Long paymentMethodId,
        boolean autoRecord,
        int remindBeforeDays
) {

    public RecurringChange toChange() {
        return RecurringChange.builder()
                .name(name)
                .amount(amount)
                .cycleDay(cycleDay)
                .categoryCode(categoryCode)
                .paymentMethodId(paymentMethodId)
                .autoRecord(autoRecord)
                .remindBeforeDays(remindBeforeDays)
                .build();
    }

}

package com.moneyminder.domain.ledger.recurring.application.port.in.dto.request;

import java.math.BigInteger;
import lombok.Builder;

@Builder
public record RecurringServiceUpdateReq(
        Long recurringId,
        Long userId,
        String name,
        BigInteger amount,
        int cycleDay,
        String categoryCode,
        Long paymentMethodId,
        boolean autoRecord,
        int remindBeforeDays
) {
}

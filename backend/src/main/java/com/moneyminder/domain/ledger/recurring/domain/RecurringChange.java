package com.moneyminder.domain.ledger.recurring.domain;

import java.math.BigInteger;
import lombok.Builder;

@Builder
public record RecurringChange(
        String name,
        BigInteger amount,
        int cycleDay,
        String categoryCode,
        Long paymentMethodId,
        boolean autoRecord,
        int remindBeforeDays
) {

}

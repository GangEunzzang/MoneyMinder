package com.moneyminder.domain.ledger.recurring.application.port.in.dto.request;

import com.moneyminder.domain.ledger.recurring.domain.Recurring;
import java.math.BigInteger;
import lombok.Builder;

@Builder
public record RecurringServiceCreateReq(
        Long userId,
        String name,
        BigInteger amount,
        int cycleDay,
        String categoryCode,
        Long paymentMethodId,
        boolean autoRecord,
        int remindBeforeDays
) {

    public Recurring toDomain() {
        return Recurring.create(userId, name, amount, cycleDay, categoryCode, paymentMethodId, autoRecord,
                remindBeforeDays);
    }
}

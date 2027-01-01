package com.moneyminder.domain.ledger.recurring.application.port.in.dto.request;

import com.moneyminder.domain.ledger.recurring.domain.Recurring;
import java.math.BigInteger;
import java.time.YearMonth;
import lombok.Builder;
import lombok.With;

@Builder
public record RecurringServiceCreateReq(
        Long userId,
        String name,
        BigInteger amount,
        int cycleDay,
        String categoryCode,
        @With Long paymentMethodId,
        boolean autoRecord,
        int remindBeforeDays,
        YearMonth lastRecordedMonth,
        YearMonth recordFrom
) {

    public Recurring toDomain(YearMonth thisMonth) {
        Recurring recurring = Recurring.create(userId, name, amount, cycleDay, categoryCode, paymentMethodId,
                autoRecord, remindBeforeDays);
        recurring.startRecording(recordFrom, thisMonth);
        recurring.acceptRecordedMonth(lastRecordedMonth, thisMonth);

        return recurring;
    }
}

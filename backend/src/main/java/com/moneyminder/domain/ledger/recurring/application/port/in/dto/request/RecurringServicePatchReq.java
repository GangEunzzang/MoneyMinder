package com.moneyminder.domain.ledger.recurring.application.port.in.dto.request;

import com.moneyminder.domain.ledger.recurring.domain.Recurring;
import com.moneyminder.domain.ledger.recurring.domain.RecurringChange;
import java.math.BigInteger;
import java.time.YearMonth;
import lombok.Builder;

/** 값이 없는 칸은 그대로 둔다. 결제수단은 0 이 와야 끊는다. */
@Builder
public record RecurringServicePatchReq(
        Long recurringId,
        Long userId,
        String name,
        BigInteger amount,
        Integer cycleDay,
        String categoryCode,
        Long paymentMethodId,
        Boolean autoRecord,
        Integer remindBeforeDays,
        YearMonth lastRecordedMonth,
        YearMonth recordFrom
) {

    public RecurringServiceUpdateReq fillFrom(Recurring recurring) {
        return RecurringServiceUpdateReq.builder()
                .recurringId(recurringId)
                .userId(userId)
                .name(name == null ? recurring.getName() : name)
                .amount(amount == null ? recurring.getAmount() : amount)
                .cycleDay(cycleDay == null ? recurring.getCycleDay() : cycleDay)
                .categoryCode(categoryCode == null ? recurring.getCategoryCode() : categoryCode)
                .paymentMethodId(paymentMethodIdAfter(recurring))
                .autoRecord(autoRecord == null ? recurring.isAutoRecord() : autoRecord)
                .remindBeforeDays(remindBeforeDays == null ? recurring.getRemindBeforeDays() : remindBeforeDays)
                .build();
    }

    private Long paymentMethodIdAfter(Recurring recurring) {
        if (paymentMethodId == null) {
            return recurring.getPaymentMethodId();
        }

        return paymentMethodId == 0 ? null : paymentMethodId;
    }
}

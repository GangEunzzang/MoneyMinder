package com.moneyminder.domain.ledger.recurring.application.port.in.dto.response;

import com.moneyminder.domain.ledger.recurring.domain.Recurring;
import java.math.BigInteger;
import java.time.LocalDate;
import java.time.YearMonth;
import lombok.Builder;

@Builder
public record RecurringRes(
        Long recurringId,
        String name,
        BigInteger amount,
        int cycleDay,
        String categoryCode,
        Long paymentMethodId,
        boolean autoRecord,
        int remindBeforeDays,
        LocalDate nextBillingDate,
        long daysUntilBilling,
        boolean settledThisMonth,
        YearMonth lastRecordedMonth,
        YearMonth recordFrom
) {

    public static RecurringRes from(Recurring recurring, LocalDate today) {
        return RecurringRes.builder()
                .recurringId(recurring.getId())
                .name(recurring.getName())
                .amount(recurring.getAmount())
                .cycleDay(recurring.getCycleDay())
                .categoryCode(recurring.getCategoryCode())
                .paymentMethodId(recurring.getPaymentMethodId())
                .autoRecord(recurring.isAutoRecord())
                .remindBeforeDays(recurring.getRemindBeforeDays())
                .nextBillingDate(recurring.nextBillingDate(today))
                .daysUntilBilling(recurring.daysUntilBilling(today))
                .settledThisMonth(recurring.isSettledThisMonth(today))
                .lastRecordedMonth(recurring.getLastRecordedMonth())
                .recordFrom(recurring.getRecordFrom())
                .build();
    }
}

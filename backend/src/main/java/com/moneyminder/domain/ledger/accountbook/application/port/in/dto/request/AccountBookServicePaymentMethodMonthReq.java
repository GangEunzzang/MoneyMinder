package com.moneyminder.domain.ledger.accountbook.application.port.in.dto.request;

import java.time.LocalDate;
import java.time.YearMonth;
import lombok.Builder;

@Builder
public record AccountBookServicePaymentMethodMonthReq(
        Long userId,
        Long paymentMethodId,
        YearMonth month
) {

    public LocalDate startDate() {
        return month.atDay(1);
    }

    public LocalDate endDate() {
        return month.atEndOfMonth();
    }
}

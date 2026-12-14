package com.moneyminder.domain.sharing.budget.application.port.in.dto.request;

import java.time.YearMonth;
import lombok.Builder;

@Builder
public record GroupBudgetServiceMonthReq(
        Long groupId,
        Long userId,
        YearMonth month
) {

}

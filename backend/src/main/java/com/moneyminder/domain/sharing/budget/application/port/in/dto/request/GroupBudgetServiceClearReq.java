package com.moneyminder.domain.sharing.budget.application.port.in.dto.request;

import java.time.YearMonth;
import lombok.Builder;

@Builder
public record GroupBudgetServiceClearReq(
        Long groupId,
        Long adminId,
        YearMonth month
) {

}

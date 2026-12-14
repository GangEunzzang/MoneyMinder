package com.moneyminder.domain.sharing.budget.application.port.in.dto.request;

import java.math.BigInteger;
import java.time.YearMonth;
import lombok.Builder;

@Builder
public record GroupBudgetServiceStatusReq(
        Long groupId,
        YearMonth month,
        BigInteger spent
) {

}

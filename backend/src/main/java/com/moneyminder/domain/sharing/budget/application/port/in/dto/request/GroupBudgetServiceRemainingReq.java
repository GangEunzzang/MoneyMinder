package com.moneyminder.domain.sharing.budget.application.port.in.dto.request;

import java.math.BigInteger;
import java.time.YearMonth;
import java.util.Map;
import lombok.Builder;

@Builder
public record GroupBudgetServiceRemainingReq(
        YearMonth month,
        Map<Long, BigInteger> spentByGroup
) {

    public GroupBudgetServiceRemainingReq {
        spentByGroup = Map.copyOf(spentByGroup);
    }

    public BigInteger spentOf(Long groupId) {
        return spentByGroup.getOrDefault(groupId, BigInteger.ZERO);
    }
}

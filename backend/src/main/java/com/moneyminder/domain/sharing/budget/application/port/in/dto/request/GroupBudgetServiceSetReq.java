package com.moneyminder.domain.sharing.budget.application.port.in.dto.request;

import com.moneyminder.domain.sharing.budget.domain.GroupBudget;
import java.math.BigInteger;
import java.time.YearMonth;
import lombok.Builder;

@Builder
public record GroupBudgetServiceSetReq(
        Long groupId,
        Long adminId,
        YearMonth month,
        BigInteger amount
) {

    public GroupBudget toDomain() {
        return GroupBudget.set(groupId, month, amount);
    }
}

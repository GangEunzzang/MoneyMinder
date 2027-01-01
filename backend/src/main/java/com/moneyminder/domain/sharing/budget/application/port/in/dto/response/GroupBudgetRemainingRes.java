package com.moneyminder.domain.sharing.budget.application.port.in.dto.response;

import com.moneyminder.domain.sharing.budget.domain.GroupBudget;
import java.math.BigInteger;

public record GroupBudgetRemainingRes(
        Long groupId,
        BigInteger remaining
) {

    public static GroupBudgetRemainingRes of(GroupBudget budget, BigInteger spent) {
        return new GroupBudgetRemainingRes(budget.getGroupId(), budget.remainingAfter(spent));
    }
}

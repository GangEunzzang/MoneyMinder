package com.moneyminder.domain.sharing.budget.application.port.in.dto.response;

import com.moneyminder.domain.sharing.budget.domain.GroupBudget;
import java.math.BigInteger;
import lombok.Builder;

@Builder
public record GroupBudgetRes(
        Long groupId,
        int year,
        int month,
        BigInteger amount
) {

    public static GroupBudgetRes from(GroupBudget budget) {
        return GroupBudgetRes.builder()
                .groupId(budget.getGroupId())
                .year(budget.getMonth().getYear())
                .month(budget.getMonth().getMonthValue())
                .amount(budget.getAmount())
                .build();
    }
}

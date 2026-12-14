package com.moneyminder.domain.sharing.budget.adapter.in.web.dto;

import com.moneyminder.domain.sharing.budget.application.port.in.dto.request.GroupBudgetServiceSetReq;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Positive;
import java.math.BigInteger;
import java.time.YearMonth;

public record GroupBudgetReq(

        @NotNull
        @Positive
        BigInteger amount
) {

    public GroupBudgetServiceSetReq toService(Long groupId, Long adminId, YearMonth month) {
        return GroupBudgetServiceSetReq.builder()
                .groupId(groupId)
                .adminId(adminId)
                .month(month)
                .amount(amount)
                .build();
    }
}

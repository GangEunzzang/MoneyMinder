package com.moneyminder.domain.budget.adapter.in.web.dto;

import com.moneyminder.domain.budget.application.port.in.dto.request.BudgetServiceUpdateReq;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.PositiveOrZero;
import java.math.BigInteger;
import lombok.Builder;

@Builder
public record BudgetUpdateReq(

        @NotNull
        @PositiveOrZero
        BigInteger amount
) {

    public BudgetServiceUpdateReq toService(Long budgetId, Long userId) {
        return BudgetServiceUpdateReq.builder()
                .budgetId(budgetId)
                .amount(amount)
                .userId(userId)
                .build();
    }
}

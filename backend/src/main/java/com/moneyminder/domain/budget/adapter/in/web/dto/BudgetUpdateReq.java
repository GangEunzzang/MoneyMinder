package com.moneyminder.domain.budget.adapter.in.web.dto;

import com.moneyminder.domain.budget.application.port.in.dto.request.BudgetServiceUpdateReq;
import jakarta.validation.constraints.NotNull;
import java.math.BigInteger;
import lombok.Builder;

@Builder
public record BudgetUpdateReq(

        @NotNull
        BigInteger amount
) {

    public BudgetServiceUpdateReq toService(Long budgetId, String userEmail) {
        return BudgetServiceUpdateReq.builder()
                .budgetId(budgetId)
                .amount(amount)
                .userEmail(userEmail)
                .build();
    }
}

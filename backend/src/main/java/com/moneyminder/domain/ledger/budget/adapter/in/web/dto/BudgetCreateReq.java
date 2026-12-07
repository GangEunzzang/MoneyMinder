package com.moneyminder.domain.ledger.budget.adapter.in.web.dto;

import com.moneyminder.domain.ledger.budget.application.port.in.dto.request.BudgetServiceCreateReq;
import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.PositiveOrZero;
import java.math.BigInteger;
import lombok.Builder;

@Builder
public record BudgetCreateReq(

        @NotNull
        @PositiveOrZero
        BigInteger amount,

        @NotNull
        @Pattern(regexp = "\\d{4}", message = "Year must be a 4-digit number")
        String year,

        @NotNull
        @Min(value = 1, message = "Month must be at least 1")
        @Max(value = 12, message = "Month must be at most 12")
        String month,

        /** 비우면 그 달 전체 한도가 된다. */
        String categoryCode
) {

    public BudgetServiceCreateReq toService(Long userId) {
        return BudgetServiceCreateReq.builder()
                .amount(amount)
                .year(Integer.valueOf(year))
                .month(Integer.valueOf(month))
                .userId(userId)
                .categoryCode(categoryCode)
                .build();
    }
}

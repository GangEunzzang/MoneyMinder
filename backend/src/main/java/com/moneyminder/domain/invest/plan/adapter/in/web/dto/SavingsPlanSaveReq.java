package com.moneyminder.domain.invest.plan.adapter.in.web.dto;

import com.moneyminder.domain.invest.plan.application.port.in.dto.request.SavingsPlanServiceSaveReq;
import com.moneyminder.domain.invest.plan.domain.type.PortfolioType;
import jakarta.validation.Valid;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;
import java.util.List;
import lombok.Builder;

@Builder
public record SavingsPlanSaveReq(

        @NotNull
        Integer emergencyMonths,

        @NotNull
        Long emergencySaved,

        @NotNull
        @Pattern(regexp = "STABLE|BALANCED|GROWTH", message = "portfolioType must be one of STABLE, BALANCED, GROWTH")
        String portfolioType,

        @NotNull
        Long pensionPaid,

        @NotNull
        Integer pensionYear,

        @NotNull
        @Valid
        List<@NotNull Allocation> allocations
) {

    @Builder
    public record Allocation(

            @NotBlank
            @Size(max = 40)
            String productCode,

            @NotBlank
            @Size(max = 40)
            String label,

            @NotNull
            Long amount
    ) {
    }

    public SavingsPlanServiceSaveReq toService(Long userId) {
        return SavingsPlanServiceSaveReq.builder()
                .userId(userId)
                .emergencyMonths(emergencyMonths)
                .emergencySaved(emergencySaved)
                .portfolioType(PortfolioType.valueOf(portfolioType))
                .pensionPaid(pensionPaid)
                .pensionYear(pensionYear)
                .allocations(allocations.stream()
                        .map(allocation -> new SavingsPlanServiceSaveReq.Allocation(allocation.productCode(),
                                allocation.label(), allocation.amount()))
                        .toList())
                .build();
    }
}

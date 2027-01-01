package com.moneyminder.domain.invest.plan.adapter.in.web.dto;

import com.moneyminder.domain.invest.plan.application.port.in.dto.request.SavingsPlanServicePatchReq;
import com.moneyminder.domain.invest.plan.domain.type.PortfolioType;
import jakarta.validation.Valid;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Pattern;
import java.util.List;
import lombok.Builder;

@Builder
public record SavingsPlanPatchReq(
        Integer emergencyMonths,

        Long emergencySaved,

        @Pattern(regexp = "STABLE|BALANCED|GROWTH", message = "portfolioType must be one of STABLE, BALANCED, GROWTH")
        String portfolioType,

        Long pensionPaid,

        Integer pensionYear,

        @Valid
        List<SavingsPlanSaveReq.@NotNull Allocation> allocations
) {

    public SavingsPlanServicePatchReq toService(Long userId) {
        return SavingsPlanServicePatchReq.builder()
                .userId(userId)
                .emergencyMonths(emergencyMonths)
                .emergencySaved(emergencySaved)
                .portfolioType(portfolioType == null ? null : PortfolioType.valueOf(portfolioType))
                .pensionPaid(pensionPaid)
                .pensionYear(pensionYear)
                .allocations(allocations == null ? null : allocations.stream()
                        .map(allocation -> new SavingsPlanServicePatchReq.Allocation(allocation.productCode(),
                                allocation.label(), allocation.amount()))
                        .toList())
                .build();
    }
}

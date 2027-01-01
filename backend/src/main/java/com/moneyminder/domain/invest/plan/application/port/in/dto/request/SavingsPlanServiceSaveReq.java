package com.moneyminder.domain.invest.plan.application.port.in.dto.request;

import com.moneyminder.domain.invest.plan.domain.SavingsAllocation;
import com.moneyminder.domain.invest.plan.domain.SavingsPlanPatch;
import com.moneyminder.domain.invest.plan.domain.type.PortfolioType;
import java.util.List;
import lombok.Builder;

@Builder
public record SavingsPlanServiceSaveReq(
        Long userId,
        int emergencyMonths,
        long emergencySaved,
        PortfolioType portfolioType,
        long pensionPaid,
        int pensionYear,
        List<Allocation> allocations
) {

    public record Allocation(
            String productCode,
            String label,
            long amount
    ) {
    }

    public SavingsPlanPatch toPatch() {
        return SavingsPlanPatch.builder()
                .emergencyMonths(emergencyMonths)
                .emergencySaved(emergencySaved)
                .portfolioType(portfolioType)
                .pensionPaid(pensionPaid)
                .pensionYear(pensionYear)
                .allocations(allocations.stream()
                        .map(allocation -> new SavingsAllocation(allocation.productCode(), allocation.label(),
                                allocation.amount()))
                        .toList())
                .build();
    }
}

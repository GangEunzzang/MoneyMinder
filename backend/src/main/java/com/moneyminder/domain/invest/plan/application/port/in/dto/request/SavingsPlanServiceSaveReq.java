package com.moneyminder.domain.invest.plan.application.port.in.dto.request;

import com.moneyminder.domain.invest.plan.domain.SavingsAllocation;
import com.moneyminder.domain.invest.plan.domain.SavingsPlan;
import com.moneyminder.domain.invest.plan.domain.SavingsPlanChange;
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

    public List<SavingsAllocation> toAllocations() {
        return allocations.stream()
                .map(allocation -> new SavingsAllocation(allocation.productCode(), allocation.label(),
                        allocation.amount()))
                .toList();
    }

    public SavingsPlan toDomain() {
        return SavingsPlan.builder()
                .userId(userId)
                .emergencyMonths(emergencyMonths)
                .emergencySaved(emergencySaved)
                .portfolioType(portfolioType)
                .pensionPaid(pensionPaid)
                .pensionYear(pensionYear)
                .allocations(toAllocations())
                .build();
    }

    public SavingsPlanChange toChange() {
        return SavingsPlanChange.builder()
                .emergencyMonths(emergencyMonths)
                .emergencySaved(emergencySaved)
                .portfolioType(portfolioType)
                .pensionPaid(pensionPaid)
                .pensionYear(pensionYear)
                .allocations(toAllocations())
                .build();
    }

}

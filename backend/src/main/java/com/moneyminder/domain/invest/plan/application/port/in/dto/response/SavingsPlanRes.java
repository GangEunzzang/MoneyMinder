package com.moneyminder.domain.invest.plan.application.port.in.dto.response;

import com.moneyminder.domain.invest.plan.domain.SavingsAllocation;
import com.moneyminder.domain.invest.plan.domain.SavingsPlan;
import java.util.List;
import lombok.Builder;

@Builder
public record SavingsPlanRes(
        int emergencyMonths,
        long emergencySaved,
        String portfolioType,
        long pensionPaid,
        int pensionYear,
        List<Allocation> allocations
) {

    @Builder
    public record Allocation(
            String productCode,
            String label,
            long amount
    ) {

        public static Allocation from(SavingsAllocation allocation) {
            return Allocation.builder()
                    .productCode(allocation.productCode())
                    .label(allocation.label())
                    .amount(allocation.amount())
                    .build();
        }
    }

    public static SavingsPlanRes from(SavingsPlan plan) {
        return SavingsPlanRes.builder()
                .emergencyMonths(plan.getEmergencyMonths())
                .emergencySaved(plan.getEmergencySaved())
                .portfolioType(plan.getPortfolioType().name())
                .pensionPaid(plan.getPensionPaid())
                .pensionYear(plan.getPensionYear())
                .allocations(plan.getAllocations().stream().map(Allocation::from).toList())
                .build();
    }
}

package com.moneyminder.domain.invest.plan.application.port.in.dto.response;

import com.moneyminder.domain.invest.plan.domain.SavingsAllocation;
import com.moneyminder.domain.invest.plan.domain.SavingsPlan;
import java.util.List;

public record SavingsPlanServiceRes(
        int emergencyMonths,
        long emergencySaved,
        String portfolioType,
        long pensionPaid,
        int pensionYear,
        List<Allocation> allocations
) {

    public record Allocation(
            String productCode,
            String label,
            long amount
    ) {

        public static Allocation from(SavingsAllocation allocation) {
            return new Allocation(allocation.productCode(), allocation.label(), allocation.amount());
        }
    }

    public static SavingsPlanServiceRes fromDomain(SavingsPlan plan) {
        return new SavingsPlanServiceRes(
                plan.getEmergencyMonths(),
                plan.getEmergencySaved(),
                plan.getPortfolioType().name(),
                plan.getPensionPaid(),
                plan.getPensionYear(),
                plan.getAllocations().stream().map(Allocation::from).toList());
    }
}

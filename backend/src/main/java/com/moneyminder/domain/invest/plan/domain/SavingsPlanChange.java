package com.moneyminder.domain.invest.plan.domain;

import com.moneyminder.domain.invest.plan.domain.type.PortfolioType;
import java.util.List;
import lombok.Builder;

@Builder
public record SavingsPlanChange(
        int emergencyMonths,
        long emergencySaved,
        PortfolioType portfolioType,
        long pensionPaid,
        int pensionYear,
        List<SavingsAllocation> allocations
) {

}

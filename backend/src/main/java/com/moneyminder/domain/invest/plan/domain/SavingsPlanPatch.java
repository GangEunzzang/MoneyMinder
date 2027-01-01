package com.moneyminder.domain.invest.plan.domain;

import com.moneyminder.domain.invest.plan.domain.type.PortfolioType;
import java.util.List;
import lombok.Builder;

/** null 은 그대로 두라는 뜻이다. */
@Builder
public record SavingsPlanPatch(
        Integer emergencyMonths,
        Long emergencySaved,
        PortfolioType portfolioType,
        Long pensionPaid,
        Integer pensionYear,
        List<SavingsAllocation> allocations
) {

}

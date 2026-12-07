package com.moneyminder.domain.invest.policy.domain;

import com.moneyminder.domain.invest.policy.domain.type.ContributionType;
import java.util.List;

public record Eligibility(
        boolean profileEntered,
        List<EligibilityCondition> conditions,
        ContributionType contributionType,
        double contributionRate
) {
}

package com.moneyminder.domain.policyproduct.domain;

import com.moneyminder.domain.policyproduct.domain.type.ContributionType;
import java.util.List;

public record Eligibility(
        boolean profileEntered,
        List<EligibilityCondition> conditions,
        ContributionType contributionType,
        double contributionRate
) {
}

package com.moneyminder.domain.policyproduct.domain;

import com.moneyminder.domain.policyproduct.domain.type.ConditionKey;
import com.moneyminder.domain.policyproduct.domain.type.Verdict;

public record EligibilityCondition(
        ConditionKey key,
        Verdict verdict
) {
}

package com.moneyminder.domain.invest.policy.domain;

import com.moneyminder.domain.invest.policy.domain.type.ConditionKey;
import com.moneyminder.domain.invest.policy.domain.type.Verdict;

public record EligibilityCondition(
        ConditionKey key,
        Verdict verdict
) {
}

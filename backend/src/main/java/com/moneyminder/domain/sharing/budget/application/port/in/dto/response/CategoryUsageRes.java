package com.moneyminder.domain.sharing.budget.application.port.in.dto.response;

import com.moneyminder.domain.sharing.budget.domain.CategoryUsage;
import java.math.BigInteger;
import lombok.Builder;

@Builder
public record CategoryUsageRes(
        String categoryCode,
        String categoryName,
        BigInteger amount,
        int count,
        int percent
) {

    public static CategoryUsageRes from(CategoryUsage usage) {
        return CategoryUsageRes.builder()
                .categoryCode(usage.categoryCode())
                .categoryName(usage.categoryName())
                .amount(usage.amount())
                .count(usage.count())
                .percent(usage.percent())
                .build();
    }
}

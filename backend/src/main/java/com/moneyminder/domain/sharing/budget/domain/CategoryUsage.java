package com.moneyminder.domain.sharing.budget.domain;

import java.math.BigDecimal;
import java.math.BigInteger;
import java.math.RoundingMode;
import lombok.Builder;

@Builder
public record CategoryUsage(
        String categoryCode,
        String categoryName,
        BigInteger amount,
        int count,
        int percent
) {

    public static final String OTHERS_CODE = "OTHERS";
    public static final String OTHERS_NAME = "그 외";

    static CategoryUsage of(String code, String name, BigInteger amount, int count, BigInteger spent) {
        return CategoryUsage.builder()
                .categoryCode(code)
                .categoryName(name)
                .amount(amount)
                .count(count)
                .percent(percentOf(amount, spent))
                .build();
    }

    public boolean isOthers() {
        return OTHERS_CODE.equals(categoryCode);
    }

    private static int percentOf(BigInteger amount, BigInteger spent) {
        if (spent.signum() == 0) {
            return 0;
        }

        return new BigDecimal(amount.multiply(BigInteger.valueOf(100)))
                .divide(new BigDecimal(spent), 0, RoundingMode.HALF_UP)
                .intValueExact();
    }
}

package com.moneyminder.domain.invest.market.domain;

import java.time.LocalDate;

public record ReferenceRate(
        String code,
        String label,
        double value,
        LocalDate asOf,
        String source
) {
}

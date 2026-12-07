package com.moneyminder.domain.invest.market.domain;

import java.time.LocalDate;

public record Quote(
        String code,
        String name,
        String group,
        double value,
        double changePercent,
        LocalDate asOf,
        String source
) {
}

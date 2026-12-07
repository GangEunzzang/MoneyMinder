package com.moneyminder.domain.invest.market.domain;

public record Quote(
        String code,
        String name,
        String group,
        double value,
        double changePercent
) {
}

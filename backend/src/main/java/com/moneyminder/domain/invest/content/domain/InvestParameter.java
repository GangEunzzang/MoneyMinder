package com.moneyminder.domain.invest.content.domain;

import com.moneyminder.domain.invest.content.domain.type.ParameterType;
import java.math.BigDecimal;
import java.time.LocalDate;
import lombok.Builder;
import lombok.Getter;
import org.springframework.util.Assert;
import org.springframework.util.StringUtils;

@Getter
public class InvestParameter {

    private static final BigDecimal RATE_LIMIT = BigDecimal.ONE;

    private final String key;
    private final ParameterType type;
    private final BigDecimal number;
    private final String text;
    private final BigDecimal min;
    private final BigDecimal max;
    private final String unit;
    private final String label;
    private final LocalDate asOf;
    private final String source;

    @Builder
    private InvestParameter(String key, ParameterType type, BigDecimal number, String text, BigDecimal min,
            BigDecimal max, String unit, String label, LocalDate asOf, String source) {
        Assert.hasText(key, "key must not be empty");
        Assert.notNull(type, "type must not be null");
        Assert.notNull(asOf, "asOf must not be null");

        this.key = key;
        this.type = type;
        this.number = number;
        this.text = text;
        this.min = min;
        this.max = max;
        this.unit = unit;
        this.label = label;
        this.asOf = asOf;
        this.source = source;
    }

    /** 손으로 고친 행이 틀렸을 때 그 값이 화면까지 가지 않게 한다. 앱은 빠진 값을 자기가 가진 값으로 채운다. */
    public boolean isServable() {
        if (type == ParameterType.TEXT) {
            return StringUtils.hasText(text);
        }
        if (number == null || !withinBounds()) {
            return false;
        }
        if (type == ParameterType.MONEY) {
            return number.signum() >= 0 && number.stripTrailingZeros().scale() <= 0;
        }
        if (type == ParameterType.RATE) {
            return number.abs().compareTo(RATE_LIMIT) <= 0;
        }

        return true;
    }

    private boolean withinBounds() {
        return (min == null || number.compareTo(min) >= 0) && (max == null || number.compareTo(max) <= 0);
    }
}

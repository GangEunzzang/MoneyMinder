package com.moneyminder.domain.investproduct.domain;

import com.moneyminder.domain.investproduct.domain.type.CalcType;
import com.moneyminder.domain.investproduct.domain.type.DetailType;
import com.moneyminder.domain.investproduct.domain.type.ProductGroup;
import com.moneyminder.domain.investproduct.domain.type.RiskGrade;
import java.time.LocalDate;
import lombok.Builder;
import lombok.Getter;
import org.springframework.util.Assert;

@Getter
public class InvestProduct {

    private final String code;
    private final ProductGroup group;
    private final String name;
    private final String icon;
    private final String summary;
    private final RiskGrade riskGrade;
    private final String lockText;
    private final DetailType detailType;
    private final String source;
    private final LocalDate asOf;
    private final CalcType calcType;
    private final Double rangeLow;
    private final Double rangeHigh;

    @Builder
    private InvestProduct(String code, ProductGroup group, String name, String icon, String summary,
            RiskGrade riskGrade, String lockText, DetailType detailType, String source, LocalDate asOf,
            CalcType calcType, Double rangeLow, Double rangeHigh) {
        Assert.hasText(code, "code must not be empty");
        Assert.notNull(group, "group must not be null");
        Assert.hasText(name, "name must not be empty");
        Assert.notNull(riskGrade, "riskGrade must not be null");
        Assert.notNull(detailType, "detailType must not be null");
        Assert.notNull(asOf, "asOf must not be null");
        Assert.notNull(calcType, "calcType must not be null");

        this.code = code;
        this.group = group;
        this.name = name;
        this.icon = icon;
        this.summary = summary;
        this.riskGrade = riskGrade;
        this.lockText = lockText;
        this.detailType = detailType;
        this.source = source;
        this.asOf = asOf;
        this.calcType = calcType;
        this.rangeLow = rangeLow;
        this.rangeHigh = rangeHigh;
    }
}

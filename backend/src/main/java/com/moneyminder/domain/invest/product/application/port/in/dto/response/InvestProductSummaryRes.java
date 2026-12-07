package com.moneyminder.domain.invest.product.application.port.in.dto.response;

import com.moneyminder.domain.invest.product.domain.InvestProduct;

public record InvestProductSummaryRes(
        String code,
        String group,
        String name,
        String icon,
        String summary,
        String riskGrade,
        String lockText,
        String detailType
) {

    public static InvestProductSummaryRes fromDomain(InvestProduct product) {
        return new InvestProductSummaryRes(
                product.getCode(),
                product.getGroup(),
                product.getName(),
                product.getIcon(),
                product.getSummary(),
                product.getRiskGrade().getCode(),
                product.getLockText(),
                product.getDetailType().name());
    }
}

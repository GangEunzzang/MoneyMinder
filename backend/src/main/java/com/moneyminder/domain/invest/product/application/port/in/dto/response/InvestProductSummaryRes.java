package com.moneyminder.domain.invest.product.application.port.in.dto.response;

import com.moneyminder.domain.invest.product.domain.InvestProduct;
import lombok.Builder;

@Builder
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

    public static InvestProductSummaryRes from(InvestProduct product) {
        return InvestProductSummaryRes.builder()
                .code(product.getCode())
                .group(product.getGroup())
                .name(product.getName())
                .icon(product.getIcon())
                .summary(product.getSummary())
                .riskGrade(product.getRiskGrade().getCode())
                .lockText(product.getLockText())
                .detailType(product.getDetailType().name())
                .build();
    }
}

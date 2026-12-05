package com.moneyminder.domain.investproduct.application.port.in.dto.response;

import com.moneyminder.domain.investproduct.domain.InvestProduct;
import com.moneyminder.domain.investproduct.domain.InvestProductDetail;
import java.time.LocalDate;
import java.util.List;
import lombok.Builder;

@Builder
public record InvestProductDetailRes(
        String code,
        String group,
        String name,
        String icon,
        String summary,
        String riskGrade,
        String lockText,
        String detailType,
        List<Fact> facts,
        List<String> goods,
        List<String> cautions,
        List<Faq> faqs,
        String source,
        LocalDate asOf,
        String calcType,
        Double rangeLow,
        Double rangeHigh
) {

    public record Fact(
            String label,
            String value
    ) {
    }

    public record Faq(
            String question,
            String answer
    ) {
    }

    public static InvestProductDetailRes fromDomain(InvestProductDetail detail) {
        InvestProduct product = detail.product();

        return InvestProductDetailRes.builder()
                .code(product.getCode())
                .group(product.getGroup().name())
                .name(product.getName())
                .icon(product.getIcon())
                .summary(product.getSummary())
                .riskGrade(product.getRiskGrade().getCode())
                .lockText(product.getLockText())
                .detailType(product.getDetailType().name())
                .facts(detail.facts().stream().map(fact -> new Fact(fact.label(), fact.value())).toList())
                .goods(detail.goods())
                .cautions(detail.cautions())
                .faqs(detail.faqs().stream().map(faq -> new Faq(faq.question(), faq.answer())).toList())
                .source(product.getSource())
                .asOf(product.getAsOf())
                .calcType(product.getCalcType().name())
                .rangeLow(product.getRangeLow())
                .rangeHigh(product.getRangeHigh())
                .build();
    }
}

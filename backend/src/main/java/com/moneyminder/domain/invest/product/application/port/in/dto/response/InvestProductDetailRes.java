package com.moneyminder.domain.invest.product.application.port.in.dto.response;

import com.moneyminder.domain.invest.product.domain.InvestProduct;
import com.moneyminder.domain.invest.product.domain.InvestProductDetail;
import com.moneyminder.domain.invest.product.domain.ProductFact;
import com.moneyminder.domain.invest.product.domain.ProductFaq;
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

    @Builder
    public record Fact(
            String label,
            String value
    ) {

        public static Fact from(ProductFact fact) {
            return Fact.builder()
                    .label(fact.label())
                    .value(fact.value())
                    .build();
        }
    }

    @Builder
    public record Faq(
            String question,
            String answer
    ) {

        public static Faq from(ProductFaq faq) {
            return Faq.builder()
                    .question(faq.question())
                    .answer(faq.answer())
                    .build();
        }
    }

    public static InvestProductDetailRes from(InvestProductDetail detail) {
        InvestProduct product = detail.product();

        return InvestProductDetailRes.builder()
                .code(product.getCode())
                .group(product.getGroup())
                .name(product.getName())
                .icon(product.getIcon())
                .summary(product.getSummary())
                .riskGrade(product.getRiskGrade().getCode())
                .lockText(product.getLockText())
                .detailType(product.getDetailType().name())
                .facts(detail.facts().stream().map(Fact::from).toList())
                .goods(detail.goods())
                .cautions(detail.cautions())
                .faqs(detail.faqs().stream().map(Faq::from).toList())
                .source(product.getSource())
                .asOf(product.getAsOf())
                .calcType(product.getCalcType().name())
                .rangeLow(product.getRangeLow())
                .rangeHigh(product.getRangeHigh())
                .build();
    }
}

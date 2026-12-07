package com.moneyminder.domain.invest.product.domain;

import java.util.List;

public record InvestProductDetail(
        InvestProduct product,
        List<ProductFact> facts,
        List<String> goods,
        List<String> cautions,
        List<ProductFaq> faqs
) {
}

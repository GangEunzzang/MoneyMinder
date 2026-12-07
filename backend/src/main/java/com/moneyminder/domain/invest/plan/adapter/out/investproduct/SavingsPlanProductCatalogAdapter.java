package com.moneyminder.domain.invest.plan.adapter.out.investproduct;

import com.moneyminder.domain.invest.plan.application.port.out.ProductCatalog;
import com.moneyminder.domain.invest.product.application.port.in.InvestProductQuery;
import com.moneyminder.domain.invest.product.application.port.in.dto.response.InvestProductSummaryRes;
import java.util.Set;
import java.util.stream.Collectors;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Component;

@RequiredArgsConstructor
@Component
public class SavingsPlanProductCatalogAdapter implements ProductCatalog {

    private final InvestProductQuery investProductQuery;

    @Override
    public Set<String> codes() {
        return investProductQuery.getAll().stream()
                .map(InvestProductSummaryRes::code)
                .collect(Collectors.toUnmodifiableSet());
    }
}

package com.moneyminder.domain.savingsplan.adapter.out.investproduct;

import com.moneyminder.domain.investproduct.application.port.in.InvestProductQuery;
import com.moneyminder.domain.investproduct.application.port.in.dto.response.InvestProductSummaryRes;
import com.moneyminder.domain.savingsplan.application.port.out.ProductCatalog;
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

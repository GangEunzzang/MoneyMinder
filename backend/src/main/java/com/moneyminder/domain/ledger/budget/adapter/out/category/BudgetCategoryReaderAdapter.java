package com.moneyminder.domain.ledger.budget.adapter.out.category;

import com.moneyminder.domain.ledger.budget.application.port.out.CategoryReader;
import com.moneyminder.domain.ledger.budget.domain.BudgetCategory;
import com.moneyminder.domain.ledger.category.application.port.in.CategoryQuery;
import java.util.Collection;
import java.util.Map;
import java.util.function.Function;
import java.util.stream.Collectors;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Component;

@RequiredArgsConstructor
@Component
public class BudgetCategoryReaderAdapter implements CategoryReader {

    private final CategoryQuery categoryQuery;

    @Override
    public boolean isUsableBy(String categoryCode, Long userId) {
        return categoryQuery.isUsableBy(categoryCode, userId);
    }

    @Override
    public Map<String, BudgetCategory> findByCodes(Collection<String> categoryCodes) {
        return categoryQuery.findByCategoryCodes(categoryCodes).stream()
                .map(category -> new BudgetCategory(category.categoryCode(), category.categoryName(),
                        category.categoryType()))
                .collect(Collectors.toMap(BudgetCategory::categoryCode, Function.identity()));
    }
}

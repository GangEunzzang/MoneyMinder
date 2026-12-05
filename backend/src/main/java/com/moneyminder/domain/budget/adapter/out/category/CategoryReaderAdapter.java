package com.moneyminder.domain.budget.adapter.out.category;

import com.moneyminder.domain.budget.application.port.out.CategoryReader;
import com.moneyminder.domain.budget.domain.BudgetCategory;
import com.moneyminder.domain.category.application.port.in.CategoryQuery;
import java.util.Collection;
import java.util.Map;
import java.util.function.Function;
import java.util.stream.Collectors;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Component;

@RequiredArgsConstructor
@Component("budgetCategoryReaderAdapter")
public class CategoryReaderAdapter implements CategoryReader {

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

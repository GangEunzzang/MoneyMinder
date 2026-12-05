package com.moneyminder.domain.accountbook.adapter.out.category;

import com.moneyminder.domain.accountbook.application.port.out.CategoryReader;
import com.moneyminder.domain.accountbook.domain.AccountBookCategory;
import com.moneyminder.domain.accountbook.domain.type.TransactionType;
import com.moneyminder.domain.category.application.port.in.CategoryQuery;
import com.moneyminder.domain.category.application.port.in.dto.response.CategoryServiceRes;
import java.util.Collection;
import java.util.Map;
import java.util.function.Function;
import java.util.stream.Collectors;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Component;

@RequiredArgsConstructor
@Component("accountBookCategoryReaderAdapter")
public class CategoryReaderAdapter implements CategoryReader {

    private final CategoryQuery categoryQuery;

    @Override
    public boolean isUsableBy(String categoryCode, Long userId) {
        return categoryQuery.isUsableBy(categoryCode, userId);
    }

    @Override
    public Map<String, AccountBookCategory> findByCodes(Collection<String> categoryCodes) {
        return categoryQuery.findByCategoryCodes(categoryCodes).stream()
                .map(this::toAccountBookCategory)
                .collect(Collectors.toMap(AccountBookCategory::categoryCode, Function.identity()));
    }

    private AccountBookCategory toAccountBookCategory(CategoryServiceRes category) {
        return new AccountBookCategory(category.categoryCode(), category.categoryName(),
                TransactionType.fromValue(category.categoryType()));
    }
}

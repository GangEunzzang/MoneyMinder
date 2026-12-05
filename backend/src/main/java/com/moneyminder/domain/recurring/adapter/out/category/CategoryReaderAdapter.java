package com.moneyminder.domain.recurring.adapter.out.category;

import com.moneyminder.domain.category.application.port.in.CategoryQuery;
import com.moneyminder.domain.recurring.application.port.out.CategoryReader;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Component;

@RequiredArgsConstructor
@Component("recurringCategoryReaderAdapter")
public class CategoryReaderAdapter implements CategoryReader {

    private final CategoryQuery query;

    @Override
    public boolean isUsableBy(String categoryCode, Long userId) {
        return query.isUsableBy(categoryCode, userId);
    }
}

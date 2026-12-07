package com.moneyminder.domain.ledger.recurring.adapter.out.category;

import com.moneyminder.domain.ledger.category.application.port.in.CategoryQuery;
import com.moneyminder.domain.ledger.recurring.application.port.out.CategoryReader;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Component;

@RequiredArgsConstructor
@Component
public class RecurringCategoryReaderAdapter implements CategoryReader {

    private final CategoryQuery query;

    @Override
    public boolean isUsableBy(String categoryCode, Long userId) {
        return query.isUsableBy(categoryCode, userId);
    }
}

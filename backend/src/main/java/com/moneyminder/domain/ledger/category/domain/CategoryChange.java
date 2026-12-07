package com.moneyminder.domain.ledger.category.domain;

import com.moneyminder.domain.ledger.category.domain.type.CategoryType;
import lombok.Builder;

@Builder
public record CategoryChange(
        String categoryName,
        CategoryType categoryType,
        String description,
        String icon,
        String color
) {

}

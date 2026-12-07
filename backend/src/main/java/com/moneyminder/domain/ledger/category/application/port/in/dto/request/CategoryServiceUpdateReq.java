package com.moneyminder.domain.ledger.category.application.port.in.dto.request;

import com.moneyminder.domain.ledger.category.domain.CategoryChange;
import com.moneyminder.domain.ledger.category.domain.type.CategoryType;
import lombok.Builder;

@Builder
public record CategoryServiceUpdateReq(
        String categoryName,
        CategoryType categoryType,
        String description,

        String icon,

        String color,

        Long categoryId,

        Long userId
) {

    public CategoryChange toChange() {
        return CategoryChange.builder()
                .categoryName(categoryName)
                .categoryType(categoryType)
                .description(description)
                .icon(icon)
                .color(color)
                .build();
    }

}

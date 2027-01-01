package com.moneyminder.domain.ledger.category.application.port.in.dto.request;

import com.moneyminder.domain.ledger.category.domain.Category;
import com.moneyminder.domain.ledger.category.domain.type.CategoryType;
import lombok.Builder;

@Builder
public record CategoryServiceCreateReq(

        String categoryName,

        Long userId,

        CategoryType categoryType,

        String description,

        String icon,

        String color,

        String clientKey

) {

    public Category toDomain() {
        return Category.create(categoryName, categoryType, description, userId, icon, color, clientKey);
    }
}

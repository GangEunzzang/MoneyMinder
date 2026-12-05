package com.moneyminder.domain.category.application.port.in.dto.request;

import com.moneyminder.domain.category.domain.type.CategoryType;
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

}

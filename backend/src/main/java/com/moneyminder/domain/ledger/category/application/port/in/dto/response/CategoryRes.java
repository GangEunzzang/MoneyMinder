package com.moneyminder.domain.ledger.category.application.port.in.dto.response;

import com.moneyminder.domain.ledger.category.domain.Category;
import lombok.Builder;

@Builder
public record CategoryRes(
        Long categoryId,
        String categoryName,
        String categoryCode,
        String categoryType,
        String description,
        String icon,
        String color,
        Boolean isCustom,
        String clientKey
) {

    public static CategoryRes from(Category category) {
        return CategoryRes.builder()
                .categoryId(category.getId())
                .categoryName(category.getCategoryName())
                .categoryCode(category.getCategoryCode())
                .categoryType(category.getCategoryType().name())
                .description(category.getDescription())
                .icon(category.getIcon())
                .color(category.getColor())
                .isCustom(category.isCustom())
                .clientKey(category.getClientKey())
                .build();
    }

}

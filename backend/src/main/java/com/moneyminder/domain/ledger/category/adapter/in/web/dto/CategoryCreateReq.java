package com.moneyminder.domain.ledger.category.adapter.in.web.dto;

import com.moneyminder.domain.ledger.category.application.port.in.dto.request.CategoryServiceCreateReq;
import com.moneyminder.domain.ledger.category.domain.type.CategoryType;
import jakarta.validation.constraints.NotEmpty;
import jakarta.validation.constraints.Size;
import lombok.Builder;

@Builder
public record CategoryCreateReq(

        @NotEmpty
        @Size(max = 255)
        String categoryName,

        @NotEmpty
        String categoryType,

        @NotEmpty
        @Size(max = 255)
        String description,

        @Size(max = 30)
        String icon,

        @Size(max = 30)
        String color,

        @Size(max = 100)
        String clientKey
) {

    public CategoryServiceCreateReq toService(Long userId) {
        return CategoryServiceCreateReq.builder()
                .categoryName(categoryName)
                .categoryType(CategoryType.fromValue(categoryType))
                .description(description)
                .userId(userId)
                .icon(icon)
                .color(color)
                .clientKey(clientKey)
                .build();
    }
}

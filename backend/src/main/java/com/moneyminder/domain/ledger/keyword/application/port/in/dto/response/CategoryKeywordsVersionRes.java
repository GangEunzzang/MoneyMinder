package com.moneyminder.domain.ledger.keyword.application.port.in.dto.response;

import com.moneyminder.domain.ledger.keyword.domain.CategoryKeywords;
import lombok.Builder;

@Builder
public record CategoryKeywordsVersionRes(
        String version
) {

    public static CategoryKeywordsVersionRes from(CategoryKeywords keywords) {
        return CategoryKeywordsVersionRes.builder()
                .version(keywords.version())
                .build();
    }
}

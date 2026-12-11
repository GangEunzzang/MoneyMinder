package com.moneyminder.domain.ledger.keyword.application.port.in.dto.response;

import com.moneyminder.domain.ledger.keyword.domain.CategoryKeywords;
import com.moneyminder.domain.ledger.keyword.domain.KeywordGroup;
import java.util.List;
import lombok.Builder;

@Builder
public record CategoryKeywordsRes(
        String version,
        List<Group> groups
) {

    @Builder
    public record Group(
            String categoryCode,
            List<String> labels,
            List<String> words
    ) {

        public static Group from(KeywordGroup group) {
            return Group.builder()
                    .categoryCode(group.categoryCode())
                    .labels(group.labels())
                    .words(group.words())
                    .build();
        }
    }

    public static CategoryKeywordsRes from(CategoryKeywords keywords) {
        return CategoryKeywordsRes.builder()
                .version(keywords.version())
                .groups(keywords.getGroups().stream().map(Group::from).toList())
                .build();
    }
}

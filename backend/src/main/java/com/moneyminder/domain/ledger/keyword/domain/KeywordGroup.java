package com.moneyminder.domain.ledger.keyword.domain;

import java.util.List;

public record KeywordGroup(
        String categoryCode,
        List<String> labels,
        List<String> words
) {

    public KeywordGroup {
        labels = List.copyOf(labels);
        words = List.copyOf(words);
    }
}

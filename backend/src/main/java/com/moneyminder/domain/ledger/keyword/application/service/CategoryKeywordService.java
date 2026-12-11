package com.moneyminder.domain.ledger.keyword.application.service;

import com.moneyminder.domain.ledger.keyword.application.port.in.CategoryKeywordQuery;
import com.moneyminder.domain.ledger.keyword.application.port.in.dto.response.CategoryKeywordsRes;
import com.moneyminder.domain.ledger.keyword.application.port.in.dto.response.CategoryKeywordsVersionRes;
import com.moneyminder.domain.ledger.keyword.application.port.out.CategoryKeywordRepository;
import com.moneyminder.domain.ledger.keyword.domain.CategoryKeywords;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@RequiredArgsConstructor
@Service
public class CategoryKeywordService implements CategoryKeywordQuery {

    private final CategoryKeywordRepository categoryKeywordRepository;

    @Override
    @Transactional(readOnly = true)
    public CategoryKeywordsRes getKeywords() {
        return CategoryKeywordsRes.from(load());
    }

    @Override
    @Transactional(readOnly = true)
    public CategoryKeywordsVersionRes getVersion() {
        return CategoryKeywordsVersionRes.from(load());
    }

    private CategoryKeywords load() {
        return CategoryKeywords.of(categoryKeywordRepository.findGroupsInOrder());
    }
}

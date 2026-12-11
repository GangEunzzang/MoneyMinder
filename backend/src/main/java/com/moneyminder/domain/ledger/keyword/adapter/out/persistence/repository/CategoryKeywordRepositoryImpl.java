package com.moneyminder.domain.ledger.keyword.adapter.out.persistence.repository;

import com.moneyminder.domain.ledger.keyword.adapter.out.persistence.entity.CategoryKeywordEntity;
import com.moneyminder.domain.ledger.keyword.application.port.out.CategoryKeywordRepository;
import com.moneyminder.domain.ledger.keyword.domain.KeywordGroup;
import java.util.List;
import java.util.Map;
import java.util.stream.Collectors;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Repository;

@RequiredArgsConstructor
@Repository
public class CategoryKeywordRepositoryImpl implements CategoryKeywordRepository {

    private final CategoryKeywordGroupJpaRepository groupJpaRepository;
    private final CategoryKeywordJpaRepository keywordJpaRepository;

    @Override
    public List<KeywordGroup> findGroupsInOrder() {
        Map<String, List<String>> words = keywordJpaRepository.findAllByOrderByWordAsc().stream()
                .collect(Collectors.groupingBy(CategoryKeywordEntity::getCategoryCode,
                        Collectors.mapping(CategoryKeywordEntity::getWord, Collectors.toList())));

        return groupJpaRepository.findAllByOrderBySortOrderAsc().stream()
                .map(group -> new KeywordGroup(group.getCategoryCode(), group.labelList(),
                        words.getOrDefault(group.getCategoryCode(), List.of())))
                .toList();
    }
}

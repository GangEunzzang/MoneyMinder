package com.moneyminder.domain.invest.content.adapter.out.persistence.repository;

import com.moneyminder.domain.invest.content.adapter.out.persistence.entity.InvestGlossaryTermEntity;
import com.moneyminder.domain.invest.content.adapter.out.persistence.entity.InvestGroupEntity;
import com.moneyminder.domain.invest.content.adapter.out.persistence.entity.InvestParameterEntity;
import com.moneyminder.domain.invest.content.adapter.out.persistence.entity.InvestTextEntity;
import com.moneyminder.domain.invest.content.application.port.out.InvestContentRepository;
import com.moneyminder.domain.invest.content.domain.GlossaryTerm;
import com.moneyminder.domain.invest.content.domain.InvestGroup;
import com.moneyminder.domain.invest.content.domain.InvestParameter;
import com.moneyminder.domain.invest.content.domain.InvestText;
import java.util.List;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Repository;

@RequiredArgsConstructor
@Repository
public class InvestContentRepositoryImpl implements InvestContentRepository {

    private final InvestGroupJpaRepository groupJpaRepository;
    private final InvestGlossaryTermJpaRepository glossaryJpaRepository;
    private final InvestParameterJpaRepository parameterJpaRepository;
    private final InvestTextJpaRepository textJpaRepository;

    @Override
    public List<InvestGroup> findGroupsInOrder() {
        return groupJpaRepository.findAllByOrderBySortOrderAsc().stream()
                .map(InvestGroupEntity::toDomain)
                .toList();
    }

    @Override
    public List<GlossaryTerm> findGlossaryInOrder() {
        return glossaryJpaRepository.findAllByOrderByGroupOrderAscSortOrderAsc().stream()
                .map(InvestGlossaryTermEntity::toDomain)
                .toList();
    }

    @Override
    public List<InvestParameter> findParametersInOrder() {
        return parameterJpaRepository.findAllByOrderBySortOrderAsc().stream()
                .map(InvestParameterEntity::toDomain)
                .toList();
    }

    @Override
    public List<InvestText> findTexts() {
        return textJpaRepository.findAllByOrderByTextKeyAsc().stream()
                .map(InvestTextEntity::toDomain)
                .toList();
    }
}

package com.moneyminder.domain.invest.market.adapter.out.persistence.repository;

import com.moneyminder.domain.invest.market.adapter.out.persistence.entity.ReferenceRateEntity;
import com.moneyminder.domain.invest.market.application.port.out.ReferenceRateRepository;
import com.moneyminder.domain.invest.market.domain.ReferenceRate;
import java.util.List;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Repository;

@RequiredArgsConstructor
@Repository
public class ReferenceRateRepositoryImpl implements ReferenceRateRepository {

    private final ReferenceRateJpaRepository jpaRepository;

    @Override
    public List<ReferenceRate> findAllInOrder() {
        return jpaRepository.findAllByOrderBySortOrderAsc().stream()
                .map(ReferenceRateEntity::toDomain)
                .toList();
    }
}

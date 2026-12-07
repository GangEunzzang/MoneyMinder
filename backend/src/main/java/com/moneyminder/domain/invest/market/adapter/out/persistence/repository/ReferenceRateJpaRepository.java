package com.moneyminder.domain.invest.market.adapter.out.persistence.repository;

import com.moneyminder.domain.invest.market.adapter.out.persistence.entity.ReferenceRateEntity;
import java.util.List;
import org.springframework.data.jpa.repository.JpaRepository;

public interface ReferenceRateJpaRepository extends JpaRepository<ReferenceRateEntity, Long> {

    List<ReferenceRateEntity> findAllByOrderBySortOrderAsc();
}

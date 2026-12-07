package com.moneyminder.domain.invest.product.adapter.out.persistence.repository;

import com.moneyminder.domain.invest.product.adapter.out.persistence.entity.InvestProductEntity;
import java.util.List;
import java.util.Optional;
import org.springframework.data.jpa.repository.JpaRepository;

public interface InvestProductJpaRepository extends JpaRepository<InvestProductEntity, Long> {

    List<InvestProductEntity> findAllByOrderBySortOrderAsc();

    Optional<InvestProductEntity> findByCode(String code);
}

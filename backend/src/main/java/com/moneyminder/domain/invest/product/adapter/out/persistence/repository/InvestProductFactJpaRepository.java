package com.moneyminder.domain.invest.product.adapter.out.persistence.repository;

import com.moneyminder.domain.invest.product.adapter.out.persistence.entity.InvestProductFactEntity;
import java.util.List;
import org.springframework.data.jpa.repository.JpaRepository;

public interface InvestProductFactJpaRepository extends JpaRepository<InvestProductFactEntity, Long> {

    List<InvestProductFactEntity> findByProductCodeOrderBySortOrderAsc(String productCode);
}

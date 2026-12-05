package com.moneyminder.domain.investproduct.adapter.out.persistence.repository;

import com.moneyminder.domain.investproduct.adapter.out.persistence.entity.InvestProductFaqEntity;
import java.util.List;
import org.springframework.data.jpa.repository.JpaRepository;

public interface InvestProductFaqJpaRepository extends JpaRepository<InvestProductFaqEntity, Long> {

    List<InvestProductFaqEntity> findByProductCodeOrderBySortOrderAsc(String productCode);
}

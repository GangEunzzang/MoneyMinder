package com.moneyminder.domain.invest.product.adapter.out.persistence.repository;

import com.moneyminder.domain.invest.product.adapter.out.persistence.entity.InvestProductNoteEntity;
import java.util.List;
import org.springframework.data.jpa.repository.JpaRepository;

public interface InvestProductNoteJpaRepository extends JpaRepository<InvestProductNoteEntity, Long> {

    List<InvestProductNoteEntity> findByProductCodeOrderBySortOrderAsc(String productCode);
}

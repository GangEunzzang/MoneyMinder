package com.moneyminder.domain.invest.content.adapter.out.persistence.repository;

import com.moneyminder.domain.invest.content.adapter.out.persistence.entity.InvestParameterEntity;
import java.util.List;
import org.springframework.data.jpa.repository.JpaRepository;

public interface InvestParameterJpaRepository extends JpaRepository<InvestParameterEntity, Long> {

    List<InvestParameterEntity> findAllByOrderBySortOrderAsc();
}

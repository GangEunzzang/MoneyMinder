package com.moneyminder.domain.invest.content.adapter.out.persistence.repository;

import com.moneyminder.domain.invest.content.adapter.out.persistence.entity.InvestGroupEntity;
import java.util.List;
import org.springframework.data.jpa.repository.JpaRepository;

public interface InvestGroupJpaRepository extends JpaRepository<InvestGroupEntity, Long> {

    List<InvestGroupEntity> findAllByOrderBySortOrderAsc();
}

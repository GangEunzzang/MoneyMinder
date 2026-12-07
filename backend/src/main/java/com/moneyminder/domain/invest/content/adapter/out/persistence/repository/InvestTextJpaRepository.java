package com.moneyminder.domain.invest.content.adapter.out.persistence.repository;

import com.moneyminder.domain.invest.content.adapter.out.persistence.entity.InvestTextEntity;
import java.util.List;
import org.springframework.data.jpa.repository.JpaRepository;

public interface InvestTextJpaRepository extends JpaRepository<InvestTextEntity, Long> {

    List<InvestTextEntity> findAllByOrderByTextKeyAsc();
}

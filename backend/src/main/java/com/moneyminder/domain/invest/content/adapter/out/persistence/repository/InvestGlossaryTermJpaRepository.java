package com.moneyminder.domain.invest.content.adapter.out.persistence.repository;

import com.moneyminder.domain.invest.content.adapter.out.persistence.entity.InvestGlossaryTermEntity;
import java.util.List;
import org.springframework.data.jpa.repository.JpaRepository;

public interface InvestGlossaryTermJpaRepository extends JpaRepository<InvestGlossaryTermEntity, Long> {

    List<InvestGlossaryTermEntity> findAllByOrderByGroupOrderAscSortOrderAsc();
}

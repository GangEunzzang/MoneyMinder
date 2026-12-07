package com.moneyminder.domain.investcontent.adapter.out.persistence.repository;

import com.moneyminder.domain.investcontent.adapter.out.persistence.entity.InvestGroupEntity;
import java.util.List;
import org.springframework.data.jpa.repository.JpaRepository;

public interface InvestGroupJpaRepository extends JpaRepository<InvestGroupEntity, Long> {

    List<InvestGroupEntity> findAllByOrderBySortOrderAsc();
}

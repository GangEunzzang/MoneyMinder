package com.moneyminder.domain.ledger.keyword.adapter.out.persistence.repository;

import com.moneyminder.domain.ledger.keyword.adapter.out.persistence.entity.CategoryKeywordGroupEntity;
import java.util.List;
import org.springframework.data.jpa.repository.JpaRepository;

public interface CategoryKeywordGroupJpaRepository extends JpaRepository<CategoryKeywordGroupEntity, Long> {

    List<CategoryKeywordGroupEntity> findAllByOrderBySortOrderAsc();
}

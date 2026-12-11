package com.moneyminder.domain.ledger.keyword.adapter.out.persistence.repository;

import com.moneyminder.domain.ledger.keyword.adapter.out.persistence.entity.CategoryKeywordEntity;
import java.util.List;
import org.springframework.data.jpa.repository.JpaRepository;

public interface CategoryKeywordJpaRepository extends JpaRepository<CategoryKeywordEntity, Long> {

    List<CategoryKeywordEntity> findAllByOrderByWordAsc();
}

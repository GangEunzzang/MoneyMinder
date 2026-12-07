package com.moneyminder.domain.ledger.budget.adapter.out.persistence.repository;

import com.moneyminder.domain.ledger.budget.adapter.out.persistence.entity.BudgetEntity;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

public interface BudgetJpaRepository extends JpaRepository<BudgetEntity, Long>, BudgetQueryRepository {

    @Modifying(flushAutomatically = true, clearAutomatically = true)
    @Query(value = "delete from budget where user_id = :userId", nativeQuery = true)
    void deleteAllByUserId(@Param("userId") Long userId);
}

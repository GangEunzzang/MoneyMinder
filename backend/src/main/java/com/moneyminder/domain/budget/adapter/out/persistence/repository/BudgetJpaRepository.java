package com.moneyminder.domain.budget.adapter.out.persistence.repository;

import com.moneyminder.domain.budget.adapter.out.persistence.entity.BudgetEntity;
import org.springframework.data.jpa.repository.JpaRepository;

public interface BudgetJpaRepository extends JpaRepository<BudgetEntity, Long>, BudgetQueryRepository {
}

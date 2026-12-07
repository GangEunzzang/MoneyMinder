package com.moneyminder.domain.ledger.budget.adapter.out.persistence.repository;

import com.moneyminder.domain.ledger.budget.adapter.out.persistence.entity.BudgetEntity;
import com.moneyminder.domain.ledger.budget.domain.BudgetSearchCond;
import java.util.List;

public interface BudgetQueryRepository {

    List<BudgetEntity> findRowsByUserIdAndSearch(Long userId, BudgetSearchCond cond);
}

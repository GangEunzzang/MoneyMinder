package com.moneyminder.domain.budget.adapter.out.persistence.repository;

import com.moneyminder.domain.budget.adapter.out.persistence.entity.BudgetEntity;
import com.moneyminder.domain.budget.domain.BudgetSearchCond;
import java.util.List;

public interface BudgetQueryRepository {

    List<BudgetEntity> findRowsByEmailAndSearch(String email, BudgetSearchCond cond);
}

package com.moneyminder.domain.ledger.budget.application.port.out;

import com.moneyminder.domain.ledger.budget.domain.Budget;
import com.moneyminder.domain.ledger.budget.domain.BudgetSearchCond;
import java.util.List;
import java.util.Optional;

public interface BudgetRepository {

    Budget save(Budget budget);

    void delete(Budget budget);

    void deleteAllInBatch();

    Budget getById(Long id);

    Optional<Budget> findById(Long id);

    List<Budget> findByUserIdAndSearch(Long userId, BudgetSearchCond cond);

    void deleteAllByUserId(Long userId);
}

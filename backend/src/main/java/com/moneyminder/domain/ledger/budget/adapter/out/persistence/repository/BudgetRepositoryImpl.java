package com.moneyminder.domain.ledger.budget.adapter.out.persistence.repository;

import com.moneyminder.domain.ledger.budget.adapter.out.persistence.entity.BudgetEntity;
import com.moneyminder.domain.ledger.budget.application.port.out.BudgetRepository;
import com.moneyminder.domain.ledger.budget.domain.Budget;
import com.moneyminder.domain.ledger.budget.domain.BudgetSearchCond;
import com.moneyminder.global.exception.BaseException;
import com.moneyminder.global.exception.ResultCode;
import java.util.List;
import java.util.Optional;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Repository;

@RequiredArgsConstructor
@Repository
public class BudgetRepositoryImpl implements BudgetRepository {

    private final BudgetJpaRepository budgetJpaRepository;

    @Override
    public Budget save(Budget budget) {
        return budgetJpaRepository.save(BudgetEntity.from(budget)).toDomain();
    }

    @Override
    public void delete(Budget budget) {
        budgetJpaRepository.delete(BudgetEntity.from(budget));
    }

    @Override
    public void deleteAllInBatch() {
        budgetJpaRepository.deleteAllInBatch();
    }

    @Override
    public Budget getById(Long id) {
        return findById(id).orElseThrow(() -> new BaseException(ResultCode.BUDGET_NOT_FOUND));
    }

    @Override
    public Optional<Budget> findById(Long id) {
        return budgetJpaRepository.findById(id).map(BudgetEntity::toDomain);
    }

    @Override
    public List<Budget> findByUserIdAndSearch(Long userId, BudgetSearchCond cond) {
        return budgetJpaRepository.findRowsByUserIdAndSearch(userId, cond).stream()
                .map(BudgetEntity::toDomain)
                .toList();
    }

    @Override
    public void deleteAllByUserId(Long userId) {
        budgetJpaRepository.deleteAllByUserId(userId);
    }
}

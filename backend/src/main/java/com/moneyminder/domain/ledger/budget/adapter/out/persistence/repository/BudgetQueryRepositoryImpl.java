package com.moneyminder.domain.ledger.budget.adapter.out.persistence.repository;

import static com.moneyminder.domain.ledger.budget.adapter.out.persistence.entity.QBudgetEntity.budgetEntity;

import com.moneyminder.domain.ledger.budget.adapter.out.persistence.entity.BudgetEntity;
import com.moneyminder.domain.ledger.budget.domain.BudgetSearchCond;
import com.querydsl.core.types.dsl.BooleanExpression;
import com.querydsl.jpa.impl.JPAQueryFactory;
import java.util.List;
import lombok.RequiredArgsConstructor;
import org.apache.commons.lang3.StringUtils;

@RequiredArgsConstructor
public class BudgetQueryRepositoryImpl implements BudgetQueryRepository {

    private final JPAQueryFactory queryFactory;

    @Override
    public List<BudgetEntity> findRowsByUserIdAndSearch(Long userId, BudgetSearchCond cond) {
        return queryFactory.selectFrom(budgetEntity)
                .where(budgetEntity.userId.eq(userId),
                        eqCategoryCode(cond.categoryCode()),
                        eqYear(cond.year()),
                        eqMonth(cond.month()))
                .fetch();
    }

    private BooleanExpression eqCategoryCode(String categoryCode) {
        return StringUtils.isBlank(categoryCode) ? null : budgetEntity.categoryCode.eq(categoryCode);
    }

    private BooleanExpression eqYear(Integer year) {
        return year != null ? budgetEntity.budgetYear.eq(year) : null;
    }

    private BooleanExpression eqMonth(Integer month) {
        return month != null ? budgetEntity.budgetMonth.eq(month) : null;
    }

}

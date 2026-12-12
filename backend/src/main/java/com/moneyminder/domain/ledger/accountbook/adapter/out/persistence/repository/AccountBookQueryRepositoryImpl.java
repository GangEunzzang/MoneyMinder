package com.moneyminder.domain.ledger.accountbook.adapter.out.persistence.repository;

import static com.moneyminder.domain.ledger.accountbook.adapter.out.persistence.entity.QAccountBookEntity.accountBookEntity;

import com.moneyminder.domain.ledger.accountbook.adapter.out.persistence.entity.AccountBookEntity;
import com.moneyminder.domain.ledger.accountbook.domain.AccountBookSearchCond;
import com.moneyminder.domain.ledger.accountbook.domain.AmountByDate;
import com.moneyminder.domain.ledger.accountbook.domain.AmountByMonth;
import com.querydsl.core.types.Projections;
import com.querydsl.core.types.dsl.BooleanExpression;
import com.querydsl.jpa.impl.JPAQueryFactory;
import java.time.LocalDate;
import java.util.List;
import lombok.RequiredArgsConstructor;
import org.apache.commons.lang3.StringUtils;

@RequiredArgsConstructor
public class AccountBookQueryRepositoryImpl implements AccountBookQueryRepository {

    private final JPAQueryFactory queryFactory;

    @Override
    public List<AccountBookEntity> findRowsByUserId(Long userId) {
        return queryFactory.selectFrom(accountBookEntity)
                .where(accountBookEntity.userId.eq(userId))
                .fetch();
    }

    @Override
    public List<AccountBookEntity> findRowsByUserIdAndSearch(Long userId, AccountBookSearchCond cond) {
        return queryFactory.selectFrom(accountBookEntity)
                .where(accountBookEntity.userId.eq(userId),
                        greaterThanEqualDate(cond.startDate()),
                        lessThanEqualDate(cond.endDate()),
                        eqCategoryCode(cond.categoryCode()),
                        containsMemo(cond.memo()),
                        eqNeedsReview(cond.needsReview()),
                        lessThanCursorId(cond.cursorId()))
                .orderBy(accountBookEntity.id.desc())
                .limit(20)
                .fetch();
    }

    @Override
    public List<AccountBookEntity> findRowsByDate(Long userId, LocalDate startDate, LocalDate endDate) {
        return queryFactory.selectFrom(accountBookEntity)
                .where(accountBookEntity.userId.eq(userId),
                        accountBookEntity.transactionDate.between(startDate, endDate))
                .fetch();
    }

    @Override
    public List<AccountBookEntity> findRowsByPaymentMethod(Long userId, Long paymentMethodId, LocalDate startDate,
            LocalDate endDate) {
        return queryFactory.selectFrom(accountBookEntity)
                .where(accountBookEntity.userId.eq(userId),
                        accountBookEntity.paymentMethodId.eq(paymentMethodId),
                        accountBookEntity.transactionDate.between(startDate, endDate))
                .fetch();
    }

    @Override
    public List<AmountByMonth> findMonthlyTotals(Long userId, int year) {
        return queryFactory.select(Projections.constructor(AmountByMonth.class,
                        accountBookEntity.transactionDate.month(),
                        accountBookEntity.transactionType,
                        accountBookEntity.amount.sum()))
                .from(accountBookEntity)
                .where(accountBookEntity.userId.eq(userId),
                        accountBookEntity.transactionDate.year().eq(year))
                .groupBy(accountBookEntity.transactionDate.month(), accountBookEntity.transactionType)
                .fetch();
    }

    @Override
    public List<AmountByDate> findDailyTotals(Long userId, LocalDate startDate, LocalDate endDate) {
        return queryFactory.select(Projections.constructor(AmountByDate.class,
                        accountBookEntity.transactionDate,
                        accountBookEntity.transactionType,
                        accountBookEntity.amount.sum()))
                .from(accountBookEntity)
                .where(accountBookEntity.userId.eq(userId),
                        accountBookEntity.transactionDate.between(startDate, endDate))
                .groupBy(accountBookEntity.transactionDate, accountBookEntity.transactionType)
                .fetch();
    }

    private BooleanExpression eqCategoryCode(String categoryCode) {
        return StringUtils.isBlank(categoryCode) ? null : accountBookEntity.categoryCode.eq(categoryCode);
    }

    private BooleanExpression lessThanEqualDate(LocalDate endDate) {
        return endDate == null ? null : accountBookEntity.transactionDate.loe(endDate);
    }

    private BooleanExpression greaterThanEqualDate(LocalDate startDate) {
        return startDate == null ? null : accountBookEntity.transactionDate.goe(startDate);
    }

    private BooleanExpression containsMemo(String memo) {
        return StringUtils.isBlank(memo) ? null : accountBookEntity.memo.contains(memo);
    }

    private BooleanExpression lessThanCursorId(Long cursorId) {
        return cursorId == null ? null : accountBookEntity.id.lt(cursorId);
    }

    private BooleanExpression eqNeedsReview(Boolean needsReview) {
        return needsReview == null ? null : accountBookEntity.needsReview.eq(needsReview);
    }
}

package com.moneyminder.domain.ledger.accountbook.adapter.out.persistence.repository;

import com.moneyminder.domain.ledger.accountbook.adapter.out.persistence.entity.AccountBookEntity;
import com.moneyminder.domain.ledger.accountbook.domain.AccountBookSearchCond;
import com.moneyminder.domain.ledger.accountbook.domain.AmountByDate;
import com.moneyminder.domain.ledger.accountbook.domain.AmountByMonth;
import java.time.LocalDate;
import java.util.List;

public interface AccountBookQueryRepository {

    List<AccountBookEntity> findRowsByUserId(Long userId);

    List<AccountBookEntity> findRowsByUserIdAndSearch(Long userId, AccountBookSearchCond cond);

    List<AccountBookEntity> findRowsByDate(Long userId, LocalDate startDate, LocalDate endDate);

    List<AccountBookEntity> findRowsByPaymentMethod(Long userId, Long paymentMethodId, LocalDate startDate,
            LocalDate endDate);

    List<AmountByMonth> findMonthlyTotals(Long userId, int year);

    List<AmountByDate> findDailyTotals(Long userId, LocalDate startDate, LocalDate endDate);
}

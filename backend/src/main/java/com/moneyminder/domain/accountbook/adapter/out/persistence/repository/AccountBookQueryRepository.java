package com.moneyminder.domain.accountbook.adapter.out.persistence.repository;

import com.moneyminder.domain.accountbook.adapter.out.persistence.entity.AccountBookEntity;
import com.moneyminder.domain.accountbook.domain.AccountBookSearchCond;
import com.moneyminder.domain.accountbook.domain.AmountByDate;
import com.moneyminder.domain.accountbook.domain.AmountByMonth;
import java.time.LocalDate;
import java.util.List;

public interface AccountBookQueryRepository {

    List<AccountBookEntity> findRowsByEmail(String email);

    List<AccountBookEntity> findRowsByEmailAndSearch(String email, AccountBookSearchCond cond);

    List<AccountBookEntity> findRowsByDate(String email, LocalDate startDate, LocalDate endDate);

    List<AmountByMonth> findMonthlyTotals(String email, int year);

    List<AmountByDate> findDailyTotals(String email, LocalDate startDate, LocalDate endDate);
}

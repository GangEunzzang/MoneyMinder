package com.moneyminder.domain.accountbook.application.port.out;

import com.moneyminder.domain.accountbook.domain.AccountBook;
import com.moneyminder.domain.accountbook.domain.AccountBookSearchCond;
import com.moneyminder.domain.accountbook.domain.AmountByDate;
import com.moneyminder.domain.accountbook.domain.AmountByMonth;
import java.time.LocalDate;
import java.util.List;
import java.util.Optional;

public interface AccountBookRepository {

    AccountBook save(AccountBook accountBook);

    void delete(AccountBook accountBook);

    void deleteAllInBatch();

    AccountBook getById(Long id);

    Optional<AccountBook> findById(Long id);

    List<AccountBook> findByEmail(String email);

    List<AccountBook> findByEmailAndSearch(String email, AccountBookSearchCond cond);

    List<AccountBook> findByDate(String email, LocalDate startDate, LocalDate endDate);

    List<AmountByMonth> findMonthlyTotals(String email, int year);

    List<AmountByDate> findDailyTotals(String email, LocalDate startDate, LocalDate endDate);
}

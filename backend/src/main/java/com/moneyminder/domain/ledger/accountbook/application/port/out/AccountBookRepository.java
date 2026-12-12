package com.moneyminder.domain.ledger.accountbook.application.port.out;

import com.moneyminder.domain.ledger.accountbook.domain.AccountBook;
import com.moneyminder.domain.ledger.accountbook.domain.AccountBookSearchCond;
import com.moneyminder.domain.ledger.accountbook.domain.AmountByDate;
import com.moneyminder.domain.ledger.accountbook.domain.AmountByMonth;
import java.time.LocalDate;
import java.util.Collection;
import java.util.List;
import java.util.Optional;

public interface AccountBookRepository {

    AccountBook save(AccountBook accountBook);

    void delete(AccountBook accountBook);

    void deleteAllInBatch();

    AccountBook getById(Long id);

    Optional<AccountBook> findById(Long id);

    List<AccountBook> findByUserId(Long userId);

    Optional<AccountBook> findByUserIdAndCaptureKey(Long userId, String captureKey);

    boolean existsDeletedByUserIdAndCaptureKey(Long userId, String captureKey);

    List<AccountBook> findByUserIdAndSearch(Long userId, AccountBookSearchCond cond);

    List<AccountBook> findByDate(Long userId, LocalDate startDate, LocalDate endDate);

    List<AccountBook> findByIds(Collection<Long> ids);

    List<AccountBook> findByPaymentMethod(Long userId, Long paymentMethodId, LocalDate startDate, LocalDate endDate);

    List<AmountByMonth> findMonthlyTotals(Long userId, int year);

    List<AmountByDate> findDailyTotals(Long userId, LocalDate startDate, LocalDate endDate);

    void deleteAllByUserId(Long userId);
}

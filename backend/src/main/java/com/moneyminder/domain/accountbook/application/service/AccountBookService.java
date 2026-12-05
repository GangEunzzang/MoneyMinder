package com.moneyminder.domain.accountbook.application.service;

import com.moneyminder.domain.accountbook.application.port.in.AccountBookQuery;
import com.moneyminder.domain.accountbook.application.port.in.AccountBookUseCase;
import com.moneyminder.domain.accountbook.application.port.in.dto.request.AccountBookServiceAutoRecordReq;
import com.moneyminder.domain.accountbook.application.port.in.dto.request.AccountBookServiceCancelCaptureReq;
import com.moneyminder.domain.accountbook.application.port.in.dto.request.AccountBookServiceCreateReq;
import com.moneyminder.domain.accountbook.application.port.in.dto.request.AccountBookServiceSearchReq;
import com.moneyminder.domain.accountbook.application.port.in.dto.request.AccountBookServiceUpdateReq;
import com.moneyminder.domain.accountbook.application.port.in.dto.response.AccountBookCategorySummaryRes;
import com.moneyminder.domain.accountbook.application.port.in.dto.response.AccountBookDefaultRes;
import com.moneyminder.domain.accountbook.application.port.in.dto.response.AccountBookMonthSummaryRes;
import com.moneyminder.domain.accountbook.application.port.in.dto.response.AccountBookYearSummaryRes;
import com.moneyminder.domain.accountbook.application.port.out.AccountBookRepository;
import com.moneyminder.domain.accountbook.application.port.out.CategoryReader;
import com.moneyminder.domain.accountbook.application.port.out.PaymentMethodReader;
import com.moneyminder.domain.accountbook.domain.AccountBook;
import com.moneyminder.domain.accountbook.domain.AccountBookCategory;
import com.moneyminder.domain.accountbook.domain.AmountByDate;
import com.moneyminder.domain.accountbook.domain.AmountByMonth;
import com.moneyminder.domain.accountbook.domain.type.TransactionType;
import com.moneyminder.global.exception.BaseException;
import com.moneyminder.global.exception.ResultCode;
import com.moneyminder.global.util.TimeUtils;
import java.math.BigInteger;
import java.time.LocalDate;
import java.util.HashMap;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.Set;
import java.util.stream.Collectors;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Slf4j
@RequiredArgsConstructor
@Service
public class AccountBookService implements AccountBookUseCase, AccountBookQuery {

    private final AccountBookRepository accountBookRepository;
    private final CategoryReader categoryReader;
    private final PaymentMethodReader paymentMethodReader;

    @Override
    @Transactional
    public AccountBookDefaultRes create(AccountBookServiceCreateReq createRequest) {
        validateReferences(createRequest.categoryCode(), createRequest.paymentMethodId(), createRequest.userId());

        Optional<AccountBook> captured = findCaptured(createRequest.userId(), createRequest.captureKey());
        if (captured.isPresent()) {
            return AccountBookDefaultRes.fromDomain(captured.get(), categoryOf(captured.get().getCategoryCode()));
        }

        AccountBookCategory category = categoryOf(createRequest.categoryCode());
        AccountBook accountBook = accountBookRepository.save(createRequest.toDomain(category.transactionType()));

        return AccountBookDefaultRes.fromDomain(accountBook, category);
    }

    @Override
    @Transactional
    public AccountBookDefaultRes update(AccountBookServiceUpdateReq updateRequest) {
        validateReferences(updateRequest.categoryCode(), updateRequest.paymentMethodId(), updateRequest.userId());

        AccountBook accountBook = accountBookRepository.getById(updateRequest.accountId());
        AccountBookCategory category = categoryOf(updateRequest.categoryCode());

        accountBook.validateOwner(updateRequest.userId());
        accountBook.update(updateRequest.categoryCode(), category.transactionType(), updateRequest.amount(),
                updateRequest.transactionDate(), updateRequest.memo(), updateRequest.paymentMethodId(),
                updateRequest.merchant());

        accountBookRepository.save(accountBook);

        return AccountBookDefaultRes.fromDomain(accountBook, category);
    }

    @Override
    @Transactional
    public void autoRecord(AccountBookServiceAutoRecordReq request) {
        accountBookRepository.save(request.toDomain(categoryOf(request.categoryCode()).transactionType()));
    }

    @Override
    @Transactional
    public AccountBookDefaultRes markReviewed(Long accountId, Long userId) {
        AccountBook accountBook = accountBookRepository.getById(accountId);

        accountBook.validateOwner(userId);
        accountBook.markReviewed();

        accountBookRepository.save(accountBook);

        return AccountBookDefaultRes.fromDomain(accountBook, categoryOf(accountBook.getCategoryCode()));
    }

    @Override
    @Transactional
    public AccountBookDefaultRes cancelCapture(AccountBookServiceCancelCaptureReq request) {
        AccountBook accountBook = findCancelTarget(request);
        AccountBookDefaultRes cancelled = AccountBookDefaultRes.fromDomain(accountBook,
                categoryOf(accountBook.getCategoryCode()));

        accountBookRepository.delete(accountBook);

        return cancelled;
    }

    @Override
    @Transactional
    public void delete(Long accountId, Long userId) {
        AccountBook accountBook = accountBookRepository.getById(accountId);

        accountBook.validateOwner(userId);

        accountBookRepository.delete(accountBook);
    }

    @Override
    @Transactional(readOnly = true)
    public AccountBookDefaultRes getById(Long accountId, Long userId) {
        AccountBook accountBook = accountBookRepository.getById(accountId);

        accountBook.validateOwner(userId);

        return AccountBookDefaultRes.fromDomain(accountBook, categoryOf(accountBook.getCategoryCode()));
    }

    @Override
    @Transactional(readOnly = true)
    public List<AccountBookDefaultRes> getByUserId(Long userId) {
        return mapToServiceResponses(accountBookRepository.findByUserId(userId));
    }

    @Override
    @Transactional(readOnly = true)
    public List<AccountBookDefaultRes> getByUserIdAndSearch(Long userId, AccountBookServiceSearchReq searchReq) {
        return mapToServiceResponses(accountBookRepository.findByUserIdAndSearch(userId, searchReq.toCond()));
    }

    @Override
    @Transactional(readOnly = true)
    public AccountBookMonthSummaryRes getMonthSummary(Long userId, Integer year, Integer month) {
        LocalDate firstDayOfMonth = LocalDate.of(year, month, 1);
        LocalDate lastDayOfMonth = firstDayOfMonth.withDayOfMonth(firstDayOfMonth.lengthOfMonth());

        List<AmountByDate> dailyTotals = accountBookRepository.findDailyTotals(userId, firstDayOfMonth, lastDayOfMonth);

        Map<Integer, AccountBookMonthSummaryRes.WeekSummary> weeklySummary = new HashMap<>();
        BigInteger monthTotalIncome = BigInteger.ZERO;
        BigInteger monthTotalExpense = BigInteger.ZERO;

        int totalWeek = TimeUtils.getWeekOfMonth(year, month);

        for (int week = 1; week <= totalWeek; week++) {
            LocalDate[] firstAndLastDayOfWeek = TimeUtils.getFirstAndLastDayOfWeek(year, month, week);

            BigInteger weekTotalIncome = sumBetween(dailyTotals, firstAndLastDayOfWeek[0], firstAndLastDayOfWeek[1],
                    TransactionType.INCOME);
            BigInteger weekTotalExpense = sumBetween(dailyTotals, firstAndLastDayOfWeek[0], firstAndLastDayOfWeek[1],
                    TransactionType.EXPENSE);

            weeklySummary.put(week, AccountBookMonthSummaryRes.WeekSummary.from(weekTotalIncome, weekTotalExpense));
            monthTotalIncome = monthTotalIncome.add(weekTotalIncome);
            monthTotalExpense = monthTotalExpense.add(weekTotalExpense);
        }

        return AccountBookMonthSummaryRes.builder()
                .year(year)
                .month(month)
                .monthTotalIncome(monthTotalIncome)
                .monthTotalExpense(monthTotalExpense)
                .weeklySummary(weeklySummary)
                .build();
    }

    @Override
    @Transactional(readOnly = true)
    public AccountBookYearSummaryRes getYearSummary(Long userId, Integer year) {
        List<AmountByMonth> monthlyTotals = accountBookRepository.findMonthlyTotals(userId, year);

        Map<Integer, AccountBookYearSummaryRes.MonthSummary> monthlySummary = new HashMap<>();
        BigInteger yearTotalIncome = BigInteger.ZERO;
        BigInteger yearTotalExpense = BigInteger.ZERO;

        for (int month = 1; month <= 12; month++) {
            BigInteger monthTotalIncome = totalOfMonth(monthlyTotals, month, TransactionType.INCOME);
            BigInteger monthTotalExpense = totalOfMonth(monthlyTotals, month, TransactionType.EXPENSE);

            monthlySummary.put(month,
                    AccountBookYearSummaryRes.MonthSummary.from(monthTotalIncome, monthTotalExpense));
            yearTotalIncome = yearTotalIncome.add(monthTotalIncome);
            yearTotalExpense = yearTotalExpense.add(monthTotalExpense);
        }

        return AccountBookYearSummaryRes.builder()
                .year(year)
                .yearTotalIncome(yearTotalIncome)
                .yearTotalExpense(yearTotalExpense)
                .monthlySummary(monthlySummary)
                .build();
    }

    @Override
    @Transactional(readOnly = true)
    public List<AccountBookCategorySummaryRes> getTotalAmountByCategory(Long userId, LocalDate startDate,
            LocalDate endDate) {
        Map<String, AccountBookCategorySummaryRes> summaryByCategoryCode = new LinkedHashMap<>();

        List<AccountBook> accountBooks = accountBookRepository.findByDate(userId, startDate, endDate);
        Map<String, AccountBookCategory> categories = categoriesOf(accountBooks);

        for (AccountBook accountBook : accountBooks) {
            AccountBookCategory category = categories.getOrDefault(accountBook.getCategoryCode(),
                    AccountBookCategory.unclassified());

            summaryByCategoryCode.merge(category.categoryCode(),
                    AccountBookCategorySummaryRes.from(category.categoryName(), category.categoryCode(),
                            accountBook.getAmount()),
                    (accumulated, added) -> AccountBookCategorySummaryRes.from(
                            accumulated.categoryName(),
                            accumulated.categoryCode(),
                            accumulated.totalSpentAmount().add(added.totalSpentAmount())));
        }

        return List.copyOf(summaryByCategoryCode.values());
    }

    private BigInteger sumBetween(List<AmountByDate> dailyTotals, LocalDate startDate, LocalDate endDate,
            TransactionType transactionType) {
        return dailyTotals.stream()
                .filter(daily -> transactionType.equals(daily.transactionType()))
                .filter(daily -> !daily.transactionDate().isBefore(startDate)
                        && !daily.transactionDate().isAfter(endDate))
                .map(AmountByDate::total)
                .reduce(BigInteger.ZERO, BigInteger::add);
    }

    private BigInteger totalOfMonth(List<AmountByMonth> monthlyTotals, int month,
            TransactionType transactionType) {
        return monthlyTotals.stream()
                .filter(monthly -> monthly.month() != null && monthly.month() == month)
                .filter(monthly -> transactionType.equals(monthly.transactionType()))
                .map(AmountByMonth::total)
                .reduce(BigInteger.ZERO, BigInteger::add);
    }

    private List<AccountBookDefaultRes> mapToServiceResponses(List<AccountBook> accountBooks) {
        Map<String, AccountBookCategory> categories = categoriesOf(accountBooks);

        return accountBooks.stream()
                .map(accountBook -> AccountBookDefaultRes.fromDomain(accountBook,
                        categories.getOrDefault(accountBook.getCategoryCode(), AccountBookCategory.unclassified())))
                .toList();
    }

    private Map<String, AccountBookCategory> categoriesOf(List<AccountBook> accountBooks) {
        Set<String> categoryCodes = accountBooks.stream()
                .map(AccountBook::getCategoryCode)
                .collect(Collectors.toSet());

        return categoryReader.findByCodes(categoryCodes);
    }

    private AccountBookCategory categoryOf(String categoryCode) {
        return categoryReader.findByCodes(List.of(categoryCode))
                .getOrDefault(categoryCode, AccountBookCategory.unclassified());
    }

    private void validateReferences(String categoryCode, Long paymentMethodId, Long userId) {
        if (!categoryReader.isUsableBy(categoryCode, userId)) {
            throw new BaseException(ResultCode.CATEGORY_NOT_FOUND);
        }

        if (paymentMethodId != null && !paymentMethodReader.isOwnedBy(paymentMethodId, userId)) {
            throw new BaseException(ResultCode.PAYMENT_METHOD_NOT_FOUND);
        }
    }

    /** 지운 자동기록은 같은 알림이 다시 올라와도 되살리지 않는다. 키는 지운 행에 남아 있다. */
    private Optional<AccountBook> findCaptured(Long userId, String captureKey) {
        if (captureKey == null || captureKey.isBlank()) {
            return Optional.empty();
        }

        if (accountBookRepository.existsDeletedByUserIdAndCaptureKey(userId, captureKey)) {
            throw new BaseException(ResultCode.ACCOUNT_BOOK_CAPTURE_DELETED);
        }

        return accountBookRepository.findByUserIdAndCaptureKey(userId, captureKey);
    }

    private AccountBook findCancelTarget(AccountBookServiceCancelCaptureReq request) {
        if (request.hasCaptureKey()) {
            return accountBookRepository.findByUserIdAndCaptureKey(request.userId(), request.captureKey())
                    .filter(AccountBook::isCaptured)
                    .orElseThrow(() -> new BaseException(ResultCode.ACCOUNT_BOOK_NOT_FOUND));
        }

        if (request.amount() == null || request.transactionDate() == null) {
            throw new BaseException(ResultCode.INVALID_INPUT_VALUE);
        }

        List<AccountBook> matches = accountBookRepository
                .findByDate(request.userId(), request.transactionDate(), request.transactionDate()).stream()
                .filter(request::matches)
                .toList();

        if (matches.isEmpty()) {
            throw new BaseException(ResultCode.ACCOUNT_BOOK_NOT_FOUND);
        }

        if (matches.size() > 1) {
            throw new BaseException(ResultCode.ACCOUNT_BOOK_CAPTURE_AMBIGUOUS);
        }

        return matches.get(0);
    }
}

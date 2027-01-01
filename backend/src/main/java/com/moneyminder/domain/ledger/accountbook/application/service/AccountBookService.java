package com.moneyminder.domain.ledger.accountbook.application.service;

import com.moneyminder.domain.ledger.accountbook.application.port.in.AccountBookQuery;
import com.moneyminder.domain.ledger.accountbook.application.port.in.AccountBookUseCase;
import com.moneyminder.domain.ledger.accountbook.application.port.in.dto.request.AccountBookServiceAutoRecordReq;
import com.moneyminder.domain.ledger.accountbook.application.port.in.dto.request.AccountBookServiceCancelCaptureReq;
import com.moneyminder.domain.ledger.accountbook.application.port.in.dto.request.AccountBookServiceCreateReq;
import com.moneyminder.domain.ledger.accountbook.application.port.in.dto.request.AccountBookServicePaymentMethodMonthReq;
import com.moneyminder.domain.ledger.accountbook.application.port.in.dto.request.AccountBookServiceSearchReq;
import com.moneyminder.domain.ledger.accountbook.application.port.in.dto.request.AccountBookServiceUpdateReq;
import com.moneyminder.domain.ledger.accountbook.application.port.in.dto.request.AccountBookServiceWithdrawReq;
import com.moneyminder.domain.ledger.accountbook.application.port.in.dto.response.AccountBookCategorySummaryRes;
import com.moneyminder.domain.ledger.accountbook.application.port.in.dto.response.AccountBookMonthSummaryRes;
import com.moneyminder.domain.ledger.accountbook.application.port.in.dto.response.AccountBookRes;
import com.moneyminder.domain.ledger.accountbook.application.port.in.dto.response.AccountBookShareRes;
import com.moneyminder.domain.ledger.accountbook.application.port.in.dto.response.AccountBookYearSummaryRes;
import com.moneyminder.domain.ledger.accountbook.application.port.out.AccountBookRepository;
import com.moneyminder.domain.ledger.accountbook.application.port.out.CategoryReader;
import com.moneyminder.domain.ledger.accountbook.application.port.out.PaymentMethodReader;
import com.moneyminder.domain.ledger.accountbook.domain.AccountBook;
import com.moneyminder.domain.ledger.accountbook.domain.AccountBookCategory;
import com.moneyminder.domain.ledger.accountbook.domain.AmountByDate;
import com.moneyminder.domain.ledger.accountbook.domain.event.AccountBookEvent;
import com.moneyminder.domain.ledger.accountbook.domain.type.TransactionType;
import com.moneyminder.global.exception.BaseException;
import com.moneyminder.global.exception.ResultCode;
import java.math.BigInteger;
import java.time.LocalDate;
import java.util.Collection;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.Set;
import java.util.stream.Collectors;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.context.ApplicationEventPublisher;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Slf4j
@RequiredArgsConstructor
@Service
public class AccountBookService implements AccountBookUseCase, AccountBookQuery {

    private final AccountBookRepository accountBookRepository;
    private final CategoryReader categoryReader;
    private final PaymentMethodReader paymentMethodReader;
    private final ApplicationEventPublisher eventPublisher;

    @Override
    @Transactional
    public AccountBookRes create(AccountBookServiceCreateReq request) {
        Optional<AccountBook> captured = findCaptured(request.userId(), request.captureKey());
        if (captured.isPresent()) {
            return AccountBookRes.from(captured.get(), categoryOf(captured.get().getCategoryCode()));
        }

        validateCategory(request.categoryCode(), request.userId());

        AccountBookServiceCreateReq createRequest = keepOwnedPaymentMethod(request);
        AccountBookCategory category = categoryOf(createRequest.categoryCode());
        AccountBook accountBook = accountBookRepository.save(createRequest.toDomain(category.transactionType()));
        eventPublisher.publishEvent(AccountBookEvent.Recorded.from(accountBook));

        return AccountBookRes.from(accountBook, category);
    }

    @Override
    @Transactional
    public AccountBookRes update(AccountBookServiceUpdateReq updateRequest) {
        AccountBook accountBook = accountBookRepository.getById(updateRequest.accountId());

        accountBook.validateOwner(updateRequest.userId());

        TransactionType transactionType = transactionTypeAfter(updateRequest, accountBook);
        accountBook.update(keepOwnedPaymentMethod(updateRequest, accountBook).toChange(transactionType));

        accountBookRepository.save(accountBook);
        eventPublisher.publishEvent(AccountBookEvent.Updated.from(accountBook));

        return AccountBookRes.from(accountBook, categoryOf(accountBook.getCategoryCode()));
    }

    @Override
    @Transactional
    public void autoRecord(AccountBookServiceAutoRecordReq request) {
        if (isRecordedOrDeleted(request.userId(), request.occurrenceKey())) {
            return;
        }

        AccountBook accountBook = accountBookRepository.save(
                request.toDomain(recurringTypeOf(request.categoryCode())));
        eventPublisher.publishEvent(AccountBookEvent.Recorded.from(accountBook));
    }

    @Override
    @Transactional
    public AccountBookRes markReviewed(Long accountId, Long userId) {
        AccountBook accountBook = accountBookRepository.getById(accountId);

        accountBook.validateOwner(userId);
        accountBook.markReviewed();

        accountBookRepository.save(accountBook);
        eventPublisher.publishEvent(AccountBookEvent.Reviewed.from(accountBook));

        return AccountBookRes.from(accountBook, categoryOf(accountBook.getCategoryCode()));
    }

    @Override
    @Transactional
    public AccountBookRes cancelCapture(AccountBookServiceCancelCaptureReq request) {
        AccountBook accountBook = findCancelTarget(request);
        AccountBookRes cancelled = AccountBookRes.from(accountBook,
                categoryOf(accountBook.getCategoryCode()));

        accountBookRepository.delete(accountBook);
        eventPublisher.publishEvent(AccountBookEvent.Deleted.from(accountBook));

        return cancelled;
    }

    @Override
    @Transactional
    public void delete(Long accountId, Long userId) {
        AccountBook accountBook = accountBookRepository.getById(accountId);

        accountBook.validateOwner(userId);

        accountBookRepository.delete(accountBook);
        eventPublisher.publishEvent(AccountBookEvent.Deleted.from(accountBook));
    }

    @Override
    @Transactional(readOnly = true)
    public AccountBookRes getById(Long accountId, Long userId) {
        AccountBook accountBook = accountBookRepository.getById(accountId);

        accountBook.validateOwner(userId);

        return AccountBookRes.from(accountBook, categoryOf(accountBook.getCategoryCode()));
    }

    @Override
    @Transactional(readOnly = true)
    public List<AccountBookRes> getByUserId(Long userId) {
        return mapToServiceResponses(accountBookRepository.findByUserId(userId));
    }

    @Override
    @Transactional(readOnly = true)
    public List<AccountBookRes> getByUserIdAndSearch(Long userId, AccountBookServiceSearchReq searchReq) {
        return mapToServiceResponses(accountBookRepository.findByUserIdAndSearch(userId, searchReq.toCond()));
    }

    @Override
    @Transactional(readOnly = true)
    public AccountBookMonthSummaryRes getMonthSummary(Long userId, Integer year, Integer month) {
        if (month < 1 || month > 12 || year < 1 || year > 9999) {
            throw new BaseException(ResultCode.INVALID_INPUT_VALUE);
        }

        LocalDate firstDayOfMonth = LocalDate.of(year, month, 1);
        LocalDate lastDayOfMonth = firstDayOfMonth.withDayOfMonth(firstDayOfMonth.lengthOfMonth());

        List<AmountByDate> dailyTotals = accountBookRepository.findDailyTotals(userId, firstDayOfMonth, lastDayOfMonth);

        return AccountBookMonthSummaryRes.from(year, month, dailyTotals);
    }

    @Override
    @Transactional(readOnly = true)
    public AccountBookYearSummaryRes getYearSummary(Long userId, Integer year) {
        return AccountBookYearSummaryRes.from(year, accountBookRepository.findMonthlyTotals(userId, year));
    }

    @Override
    @Transactional(readOnly = true)
    public List<AccountBookCategorySummaryRes> getTotalAmountByCategory(Long userId, LocalDate startDate,
            LocalDate endDate) {
        List<AccountBook> accountBooks = accountBookRepository.findByDate(userId, startDate, endDate);
        Map<String, AccountBookCategory> categories = categoriesOf(accountBooks);

        Map<AccountBookCategory, BigInteger> totalByCategory = new LinkedHashMap<>();
        for (AccountBook accountBook : accountBooks) {
            AccountBookCategory category = categories.getOrDefault(accountBook.getCategoryCode(),
                    AccountBookCategory.unclassified()).withTypeOf(accountBook);

            totalByCategory.merge(category, accountBook.getAmount(), BigInteger::add);
        }

        return totalByCategory.entrySet().stream()
                .map(entry -> AccountBookCategorySummaryRes.from(entry.getKey(), entry.getValue()))
                .toList();
    }

    @Override
    @Transactional(readOnly = true)
    public List<AccountBookShareRes> findByIds(Collection<Long> accountIds) {
        return toShareResponses(accountBookRepository.findByIds(accountIds));
    }

    @Override
    @Transactional(readOnly = true)
    public List<AccountBookShareRes> findByPaymentMethodInMonth(AccountBookServicePaymentMethodMonthReq request) {
        return toShareResponses(accountBookRepository.findByPaymentMethod(request.userId(),
                request.paymentMethodId(), request.startDate(), request.endDate()));
    }

    private List<AccountBookShareRes> toShareResponses(List<AccountBook> accountBooks) {
        if (accountBooks.isEmpty()) {
            return List.of();
        }

        Map<String, AccountBookCategory> categories = categoriesOf(accountBooks);

        return accountBooks.stream()
                .map(accountBook -> AccountBookShareRes.from(accountBook,
                        categories.getOrDefault(accountBook.getCategoryCode(), AccountBookCategory.unclassified())))
                .toList();
    }

    private List<AccountBookRes> mapToServiceResponses(List<AccountBook> accountBooks) {
        Map<String, AccountBookCategory> categories = categoriesOf(accountBooks);

        return accountBooks.stream()
                .map(accountBook -> AccountBookRes.from(accountBook,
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

    /** 카테고리가 지워져도 고정지출은 지출이다. */
    private TransactionType recurringTypeOf(String categoryCode) {
        AccountBookCategory category = categoryReader.findByCodes(List.of(categoryCode)).get(categoryCode);

        return category == null ? TransactionType.EXPENSE : category.transactionType();
    }

    /** 기기에 다른 계정의 결제수단 번호가 남아 있을 수 있다. 거절하면 기록이 영영 올라오지 못한다. */
    private AccountBookServiceCreateReq keepOwnedPaymentMethod(AccountBookServiceCreateReq request) {
        if (request.paymentMethodId() == null
                || paymentMethodReader.isOwnedBy(request.paymentMethodId(), request.userId())) {
            return request;
        }

        return request.withPaymentMethodId(null);
    }

    /** 지운 결제수단으로 낸 기록도 고칠 수 있다. 원래 달려 있던 번호면 그대로 둔다. */
    private AccountBookServiceUpdateReq keepOwnedPaymentMethod(AccountBookServiceUpdateReq request,
            AccountBook accountBook) {
        if (request.paymentMethodId() == null
                || request.paymentMethodId().equals(accountBook.getPaymentMethodId())
                || paymentMethodReader.isOwnedBy(request.paymentMethodId(), request.userId())) {
            return request;
        }

        return request.withPaymentMethodId(null);
    }

    /** 다른 기기에서 지운 카테고리의 기록도 고칠 수 있다. 그때 수입 · 지출은 원래 것을 지킨다. */
    private TransactionType transactionTypeAfter(AccountBookServiceUpdateReq request, AccountBook accountBook) {
        String categoryCode = request.categoryCode();
        if (categoryCode.equals(accountBook.getCategoryCode())
                && !categoryReader.isUsableBy(categoryCode, request.userId())) {
            return accountBook.getTransactionType();
        }

        validateCategory(categoryCode, request.userId());
        return categoryOf(categoryCode).transactionType();
    }

    private void validateCategory(String categoryCode, Long userId) {
        if (!categoryReader.isUsableBy(categoryCode, userId)) {
            throw new BaseException(ResultCode.CATEGORY_NOT_FOUND);
        }
    }

    /** 지운 기록은 같은 키로 다시 올라와도 되살리지 않는다. 키는 지운 행에 남아 있다. */
    private Optional<AccountBook> findCaptured(Long userId, String captureKey) {
        if (captureKey == null || captureKey.isBlank()) {
            return Optional.empty();
        }

        if (accountBookRepository.existsDeletedByUserIdAndCaptureKey(userId, captureKey)) {
            throw new BaseException(ResultCode.ACCOUNT_BOOK_CAPTURE_DELETED);
        }

        return accountBookRepository.findByUserIdAndCaptureKey(userId, captureKey);
    }

    private boolean isRecordedOrDeleted(Long userId, String captureKey) {
        return accountBookRepository.existsDeletedByUserIdAndCaptureKey(userId, captureKey)
                || accountBookRepository.findByUserIdAndCaptureKey(userId, captureKey).isPresent();
    }

    private AccountBook findCancelTarget(AccountBookServiceCancelCaptureReq request) {
        if (request.hasCaptureKey()) {
            return accountBookRepository.findByUserIdAndCaptureKey(request.userId(), request.captureKey())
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

    @Transactional
    @Override
    public void deleteAllByUser(AccountBookServiceWithdrawReq request) {
        accountBookRepository.deleteAllByUserId(request.userId());
    }
}

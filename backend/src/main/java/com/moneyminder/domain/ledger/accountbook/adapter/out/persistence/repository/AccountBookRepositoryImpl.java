package com.moneyminder.domain.ledger.accountbook.adapter.out.persistence.repository;

import com.moneyminder.domain.ledger.accountbook.adapter.out.persistence.entity.AccountBookEntity;
import com.moneyminder.domain.ledger.accountbook.application.port.out.AccountBookRepository;
import com.moneyminder.domain.ledger.accountbook.domain.AccountBook;
import com.moneyminder.domain.ledger.accountbook.domain.AccountBookSearchCond;
import com.moneyminder.domain.ledger.accountbook.domain.AmountByDate;
import com.moneyminder.domain.ledger.accountbook.domain.AmountByMonth;
import com.moneyminder.global.exception.BaseException;
import com.moneyminder.global.exception.ResultCode;
import java.time.LocalDate;
import java.util.Collection;
import java.util.List;
import java.util.Optional;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Repository;

@RequiredArgsConstructor
@Repository
public class AccountBookRepositoryImpl implements AccountBookRepository {

    private final AccountBookJpaRepository jpaRepository;

    @Override
    public AccountBook save(AccountBook accountBook) {
        return jpaRepository.save(AccountBookEntity.from(accountBook)).toDomain();
    }

    @Override
    public void delete(AccountBook accountBook) {
        jpaRepository.delete(AccountBookEntity.from(accountBook));
    }

    @Override
    public void deleteAllInBatch() {
        jpaRepository.deleteAllInBatch();
    }

    @Override
    public AccountBook getById(Long id) {
        return findById(id).orElseThrow(() -> new BaseException(ResultCode.ACCOUNT_BOOK_NOT_FOUND));
    }

    @Override
    public Optional<AccountBook> findById(Long id) {
        return jpaRepository.findById(id)
                .map(AccountBookEntity::toDomain);
    }

    @Override
    public List<AccountBook> findByUserId(Long userId) {
        return toDomains(jpaRepository.findRowsByUserId(userId));
    }

    @Override
    public Optional<AccountBook> findByUserIdAndCaptureKey(Long userId, String captureKey) {
        return jpaRepository.findByUserIdAndCaptureKey(userId, captureKey).map(AccountBookEntity::toDomain);
    }

    @Override
    public boolean existsDeletedByUserIdAndCaptureKey(Long userId, String captureKey) {
        return jpaRepository.countDeletedByUserIdAndCaptureKey(userId, captureKey) > 0;
    }

    @Override
    public List<AccountBook> findByUserIdAndSearch(Long userId, AccountBookSearchCond cond) {
        return toDomains(jpaRepository.findRowsByUserIdAndSearch(userId, cond));
    }

    @Override
    public List<AccountBook> findByDate(Long userId, LocalDate startDate, LocalDate endDate) {
        return toDomains(jpaRepository.findRowsByDate(userId, startDate, endDate));
    }

    @Override
    public List<AccountBook> findByIds(Collection<Long> ids) {
        if (ids.isEmpty()) {
            return List.of();
        }

        return toDomains(jpaRepository.findAllById(ids));
    }

    @Override
    public List<AccountBook> findByPaymentMethod(Long userId, Long paymentMethodId, LocalDate startDate,
            LocalDate endDate) {
        return toDomains(jpaRepository.findRowsByPaymentMethod(userId, paymentMethodId, startDate, endDate));
    }

    @Override
    public List<AmountByMonth> findMonthlyTotals(Long userId, int year) {
        return jpaRepository.findMonthlyTotals(userId, year);
    }

    @Override
    public List<AmountByDate> findDailyTotals(Long userId, LocalDate startDate, LocalDate endDate) {
        return jpaRepository.findDailyTotals(userId, startDate, endDate);
    }

    private List<AccountBook> toDomains(List<AccountBookEntity> entities) {
        return entities.stream()
                .map(AccountBookEntity::toDomain)
                .toList();
    }

    @Override
    public void deleteAllByUserId(Long userId) {
        jpaRepository.deleteAllByUserId(userId);
    }
}

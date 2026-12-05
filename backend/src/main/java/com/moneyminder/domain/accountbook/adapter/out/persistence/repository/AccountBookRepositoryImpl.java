package com.moneyminder.domain.accountbook.adapter.out.persistence.repository;

import com.moneyminder.domain.accountbook.adapter.out.persistence.entity.AccountBookEntity;
import com.moneyminder.domain.accountbook.application.port.out.AccountBookRepository;
import com.moneyminder.domain.accountbook.domain.AccountBook;
import com.moneyminder.domain.accountbook.domain.AccountBookSearchCond;
import com.moneyminder.domain.accountbook.domain.AmountByDate;
import com.moneyminder.domain.accountbook.domain.AmountByMonth;
import com.moneyminder.global.exception.BaseException;
import com.moneyminder.global.exception.ResultCode;
import java.time.LocalDate;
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
    public List<AccountBook> findByEmail(String email) {
        return toDomains(jpaRepository.findRowsByEmail(email));
    }

    @Override
    public List<AccountBook> findByEmailAndSearch(String email, AccountBookSearchCond cond) {
        return toDomains(jpaRepository.findRowsByEmailAndSearch(email, cond));
    }

    @Override
    public List<AccountBook> findByDate(String email, LocalDate startDate, LocalDate endDate) {
        return toDomains(jpaRepository.findRowsByDate(email, startDate, endDate));
    }

    @Override
    public List<AmountByMonth> findMonthlyTotals(String email, int year) {
        return jpaRepository.findMonthlyTotals(email, year);
    }

    @Override
    public List<AmountByDate> findDailyTotals(String email, LocalDate startDate, LocalDate endDate) {
        return jpaRepository.findDailyTotals(email, startDate, endDate);
    }

    private List<AccountBook> toDomains(List<AccountBookEntity> entities) {
        return entities.stream()
                .map(AccountBookEntity::toDomain)
                .toList();
    }
}

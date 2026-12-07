package com.moneyminder.domain.ledger.recurring.adapter.out.persistence.repository;

import com.moneyminder.domain.ledger.recurring.adapter.out.persistence.entity.RecurringEntity;
import com.moneyminder.domain.ledger.recurring.application.port.out.RecurringRepository;
import com.moneyminder.domain.ledger.recurring.domain.Recurring;
import com.moneyminder.global.exception.BaseException;
import com.moneyminder.global.exception.ResultCode;
import java.time.LocalDateTime;
import java.time.YearMonth;
import java.util.List;
import java.util.Optional;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Repository;

@RequiredArgsConstructor
@Repository
public class RecurringRepositoryImpl implements RecurringRepository {

    private final RecurringJpaRepository jpaRepository;

    @Override
    public Recurring save(Recurring recurring) {
        return jpaRepository.save(RecurringEntity.from(recurring)).toDomain();
    }

    @Override
    public void delete(Recurring recurring) {
        jpaRepository.delete(RecurringEntity.from(recurring));
    }

    @Override
    public void deleteAllInBatch() {
        jpaRepository.deleteAllInBatch();
    }

    @Override
    public Recurring getById(Long id) {
        return findById(id).orElseThrow(() -> new BaseException(ResultCode.RECURRING_NOT_FOUND));
    }

    @Override
    public Optional<Recurring> findById(Long id) {
        return jpaRepository.findById(id).map(RecurringEntity::toDomain);
    }

    @Override
    public List<Recurring> findByUserId(Long userId) {
        return jpaRepository.findByUserIdOrderByCycleDayAscIdAsc(userId).stream()
                .map(RecurringEntity::toDomain)
                .toList();
    }

    @Override
    public boolean claimMonth(Long id, YearMonth month) {
        return jpaRepository.claimMonth(id, month.toString(), LocalDateTime.now()) == 1;
    }

    @Override
    public void deleteAllByUserId(Long userId) {
        jpaRepository.deleteAllByUserId(userId);
    }
}

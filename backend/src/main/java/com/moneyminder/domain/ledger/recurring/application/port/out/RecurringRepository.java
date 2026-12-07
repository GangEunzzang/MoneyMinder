package com.moneyminder.domain.ledger.recurring.application.port.out;

import com.moneyminder.domain.ledger.recurring.domain.Recurring;
import java.time.YearMonth;
import java.util.List;
import java.util.Optional;

public interface RecurringRepository {

    Recurring save(Recurring recurring);

    void delete(Recurring recurring);

    void deleteAllInBatch();

    Recurring getById(Long id);

    Optional<Recurring> findById(Long id);

    List<Recurring> findByUserId(Long userId);

    /** 그 달을 아직 아무도 기록하지 않았을 때만 찍는다. 찍은 쪽만 true 를 받는다. */
    boolean claimMonth(Long id, YearMonth month);

    void deleteAllByUserId(Long userId);
}

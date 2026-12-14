package com.moneyminder.domain.sharing.share.application.port.out;

import com.moneyminder.domain.sharing.share.domain.RecordShare;
import java.time.YearMonth;
import java.util.Collection;
import java.util.List;
import java.util.Optional;
import java.util.Set;

public interface RecordShareRepository {

    RecordShare save(RecordShare share);

    void saveAll(Collection<RecordShare> shares);

    Optional<RecordShare> findByAccountBookId(Long accountBookId);

    boolean existsByAccountBookId(Long accountBookId);

    Set<Long> findAccountBookIdsIn(Collection<Long> accountBookIds);

    List<RecordShare> findSharedInMonth(Long groupId, YearMonth month);

    List<RecordShare> findSharedInMonth(Collection<Long> groupIds, YearMonth month);

    List<RecordShare> findSharedBy(Long groupId, Long userId);

    void deleteByAccountBookId(Long accountBookId);

    void deleteByGroupIdAndUserId(Long groupId, Long userId);

    void deleteByUserId(Long userId);
}

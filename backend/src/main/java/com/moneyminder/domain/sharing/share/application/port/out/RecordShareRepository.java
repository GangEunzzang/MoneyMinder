package com.moneyminder.domain.sharing.share.application.port.out;

import com.moneyminder.domain.sharing.share.domain.RecordShare;
import java.time.YearMonth;
import java.util.Collection;
import java.util.List;
import java.util.Optional;
import java.util.Set;

public interface RecordShareRepository {

    RecordShare save(RecordShare share);

    /** 이 기록의 행이 이미 있으면 넣지 않고 false. 같은 순간에 넣는 쪽이 있으면 그쪽이 끝날 때까지 기다린다. */
    boolean insertIfAbsent(RecordShare share);

    Optional<RecordShare> findByAccountBookIdForUpdate(Long accountBookId);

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

package com.moneyminder.domain.sharing.share.adapter.out.persistence.repository;

import com.moneyminder.domain.sharing.share.adapter.out.persistence.entity.RecordShareEntity;
import com.moneyminder.domain.sharing.share.application.port.out.RecordShareRepository;
import com.moneyminder.domain.sharing.share.domain.RecordShare;
import com.moneyminder.domain.sharing.share.domain.type.RecordShareState;
import jakarta.persistence.EntityManager;
import java.time.LocalDateTime;
import java.time.YearMonth;
import java.util.Collection;
import java.util.HashSet;
import java.util.List;
import java.util.Optional;
import java.util.Set;
import lombok.RequiredArgsConstructor;
import org.springframework.dao.DuplicateKeyException;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Repository;

@RequiredArgsConstructor
@Repository
public class RecordShareRepositoryImpl implements RecordShareRepository {

    private static final String INSERT = """
            insert into record_share
                (account_book_id, group_id, user_id, state, via, transaction_date, create_time, update_time)
            values (?, ?, ?, ?, ?, ?, ?, ?)
            """;

    private final RecordShareJpaRepository jpaRepository;
    private final EntityManager entityManager;
    private final JdbcTemplate jdbcTemplate;

    @Override
    public RecordShare save(RecordShare share) {
        if (share.getId() == null) {
            return jpaRepository.save(RecordShareEntity.from(share)).toDomain();
        }

        RecordShareEntity entity = jpaRepository.getReferenceById(share.getId());
        entity.update(share);

        return entity.toDomain();
    }

    // JPA 로 넣다 고유키에 걸리면 세션과 트랜잭션을 버려야 한다
    @Override
    public boolean insertIfAbsent(RecordShare share) {
        LocalDateTime now = LocalDateTime.now();
        try {
            jdbcTemplate.update(INSERT, share.getAccountBookId(), share.getGroupId(), share.getUserId(),
                    share.getState().name(), share.getVia().name(), share.getTransactionDate(), now, now);
            return true;
        } catch (DuplicateKeyException e) {
            return false;
        }
    }

    @Override
    public Optional<RecordShare> findByAccountBookIdForUpdate(Long accountBookId) {
        // 기다리는 동안 바뀐 가계부를 다시 읽게 한다. 세션에 남은 기록은 새로 읽어도 옛 값이다
        entityManager.flush();
        entityManager.clear();

        return jpaRepository.findByAccountBookIdForUpdate(accountBookId).map(RecordShareEntity::toDomain);
    }

    @Override
    public Optional<RecordShare> findByAccountBookId(Long accountBookId) {
        return jpaRepository.findByAccountBookId(accountBookId).map(RecordShareEntity::toDomain);
    }

    @Override
    public boolean existsByAccountBookId(Long accountBookId) {
        return jpaRepository.existsByAccountBookId(accountBookId);
    }

    @Override
    public Set<Long> findAccountBookIdsIn(Collection<Long> accountBookIds) {
        if (accountBookIds.isEmpty()) {
            return Set.of();
        }

        return new HashSet<>(jpaRepository.findAccountBookIdsIn(accountBookIds));
    }

    @Override
    public List<RecordShare> findSharedInMonth(Long groupId, YearMonth month) {
        return jpaRepository.findInPeriod(groupId, RecordShareState.SHARED, month.atDay(1), month.atEndOfMonth())
                .stream()
                .map(RecordShareEntity::toDomain)
                .toList();
    }

    @Override
    public List<RecordShare> findSharedInMonth(Collection<Long> groupIds, YearMonth month) {
        if (groupIds.isEmpty()) {
            return List.of();
        }

        return jpaRepository.findInPeriod(groupIds, RecordShareState.SHARED, month.atDay(1), month.atEndOfMonth())
                .stream()
                .map(RecordShareEntity::toDomain)
                .toList();
    }

    @Override
    public List<RecordShare> findSharedBy(Long groupId, Long userId) {
        return jpaRepository.findByGroupIdAndUserIdAndState(groupId, userId, RecordShareState.SHARED).stream()
                .map(RecordShareEntity::toDomain)
                .toList();
    }

    @Override
    public void deleteByAccountBookId(Long accountBookId) {
        jpaRepository.deleteByAccountBookId(accountBookId);
    }

    @Override
    public void deleteByGroupIdAndUserId(Long groupId, Long userId) {
        jpaRepository.deleteByGroupIdAndUserId(groupId, userId);
    }

    @Override
    public void deleteByUserId(Long userId) {
        jpaRepository.deleteByUserId(userId);
    }
}

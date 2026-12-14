package com.moneyminder.domain.sharing.share.adapter.out.persistence.repository;

import com.moneyminder.domain.sharing.share.adapter.out.persistence.entity.RecordShareEntity;
import com.moneyminder.domain.sharing.share.application.port.out.RecordShareRepository;
import com.moneyminder.domain.sharing.share.domain.RecordShare;
import com.moneyminder.domain.sharing.share.domain.type.RecordShareState;
import java.time.YearMonth;
import java.util.Collection;
import java.util.HashSet;
import java.util.List;
import java.util.Optional;
import java.util.Set;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Repository;

@RequiredArgsConstructor
@Repository
public class RecordShareRepositoryImpl implements RecordShareRepository {

    private final RecordShareJpaRepository jpaRepository;

    @Override
    public RecordShare save(RecordShare share) {
        if (share.getId() == null) {
            return jpaRepository.save(RecordShareEntity.from(share)).toDomain();
        }

        RecordShareEntity entity = jpaRepository.getReferenceById(share.getId());
        entity.update(share);

        return entity.toDomain();
    }

    @Override
    public void saveAll(Collection<RecordShare> shares) {
        jpaRepository.saveAll(shares.stream().map(RecordShareEntity::from).toList());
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

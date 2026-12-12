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
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.stereotype.Repository;
import org.springframework.transaction.PlatformTransactionManager;
import org.springframework.transaction.TransactionDefinition;
import org.springframework.transaction.support.TransactionTemplate;

@Repository
public class RecordShareRepositoryImpl implements RecordShareRepository {

    private final RecordShareJpaRepository jpaRepository;
    private final TransactionTemplate separateTransaction;

    public RecordShareRepositoryImpl(RecordShareJpaRepository jpaRepository,
            PlatformTransactionManager transactionManager) {
        this.jpaRepository = jpaRepository;
        this.separateTransaction = new TransactionTemplate(transactionManager);
        this.separateTransaction.setPropagationBehavior(TransactionDefinition.PROPAGATION_REQUIRES_NEW);
    }

    @Override
    public RecordShare save(RecordShare share) {
        if (share.getId() == null) {
            return jpaRepository.save(RecordShareEntity.from(share)).toDomain();
        }

        RecordShareEntity entity = jpaRepository.getReferenceById(share.getId());
        entity.update(share);

        return entity.toDomain();
    }

    // 제약 위반은 그 트랜잭션을 되돌림 전용으로 만든다. 따로 열어야 부른 쪽 트랜잭션이 그대로 커밋된다
    @Override
    public boolean saveIfAbsent(RecordShare share) {
        try {
            separateTransaction.executeWithoutResult(status -> jpaRepository.saveAndFlush(RecordShareEntity.from(share)));
            return true;
        } catch (DataIntegrityViolationException alreadyShared) {
            return false;
        }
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

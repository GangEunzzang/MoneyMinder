package com.moneyminder.domain.sharing.share.adapter.out.persistence.repository;

import com.moneyminder.domain.sharing.share.adapter.out.persistence.entity.AutoShareRuleEntity;
import com.moneyminder.domain.sharing.share.application.port.out.AutoShareRuleRepository;
import com.moneyminder.domain.sharing.share.domain.AutoShareRule;
import java.util.List;
import java.util.Optional;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Repository;

@RequiredArgsConstructor
@Repository
public class AutoShareRuleRepositoryImpl implements AutoShareRuleRepository {

    private final AutoShareRuleJpaRepository jpaRepository;

    @Override
    public AutoShareRule save(AutoShareRule rule) {
        if (rule.getId() == null) {
            return jpaRepository.save(AutoShareRuleEntity.from(rule)).toDomain();
        }

        AutoShareRuleEntity entity = jpaRepository.getReferenceById(rule.getId());
        entity.update(rule);

        return entity.toDomain();
    }

    @Override
    public Optional<AutoShareRule> findByPaymentMethodId(Long paymentMethodId) {
        return jpaRepository.findByPaymentMethodId(paymentMethodId).map(AutoShareRuleEntity::toDomain);
    }

    @Override
    public List<AutoShareRule> findByGroupIdAndUserId(Long groupId, Long userId) {
        return jpaRepository.findByGroupIdAndUserId(groupId, userId).stream()
                .map(AutoShareRuleEntity::toDomain)
                .toList();
    }

    @Override
    public int countByGroupIdAndUserId(Long groupId, Long userId) {
        return jpaRepository.countByGroupIdAndUserId(groupId, userId);
    }

    @Override
    public void deleteByPaymentMethodId(Long paymentMethodId) {
        jpaRepository.deleteByPaymentMethodId(paymentMethodId);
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

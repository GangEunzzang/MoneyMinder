package com.moneyminder.domain.ledger.paymentmethod.adapter.out.persistence.repository;

import com.moneyminder.domain.ledger.paymentmethod.adapter.out.persistence.entity.PaymentMethodEntity;
import com.moneyminder.domain.ledger.paymentmethod.application.port.out.PaymentMethodRepository;
import com.moneyminder.domain.ledger.paymentmethod.domain.PaymentMethod;
import com.moneyminder.global.exception.BaseException;
import com.moneyminder.global.exception.ResultCode;
import java.util.List;
import java.util.Optional;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Repository;

@RequiredArgsConstructor
@Repository
public class PaymentMethodRepositoryImpl implements PaymentMethodRepository {

    private final PaymentMethodJpaRepository jpaRepository;

    @Override
    public PaymentMethod save(PaymentMethod paymentMethod) {
        return jpaRepository.save(PaymentMethodEntity.from(paymentMethod)).toDomain();
    }

    @Override
    public void delete(PaymentMethod paymentMethod) {
        jpaRepository.delete(PaymentMethodEntity.from(paymentMethod));
    }

    @Override
    public void deleteAllInBatch() {
        jpaRepository.deleteAllInBatch();
    }

    @Override
    public PaymentMethod getById(Long id) {
        return findById(id).orElseThrow(() -> new BaseException(ResultCode.PAYMENT_METHOD_NOT_FOUND));
    }

    @Override
    public Optional<PaymentMethod> findById(Long id) {
        return jpaRepository.findById(id).map(PaymentMethodEntity::toDomain);
    }

    @Override
    public List<PaymentMethod> findByUserId(Long userId) {
        return jpaRepository.findByUserIdOrderBySortOrderAscIdAsc(userId).stream()
                .map(PaymentMethodEntity::toDomain)
                .toList();
    }

    @Override
    public boolean existsByIdAndUserId(Long id, Long userId) {
        return jpaRepository.existsByIdAndUserId(id, userId);
    }

    @Override
    public Optional<PaymentMethod> findByUserIdAndCaptureAlias(Long userId, String captureAlias) {
        return jpaRepository.findByUserIdAndCaptureAlias(userId, captureAlias).map(PaymentMethodEntity::toDomain);
    }

    @Override
    public Optional<PaymentMethod> findByUserIdAndClientKey(Long userId, String clientKey) {
        return jpaRepository.findByUserIdAndClientKey(userId, clientKey).map(PaymentMethodEntity::toDomain);
    }

    @Override
    public boolean existsDeletedByUserIdAndClientKey(Long userId, String clientKey) {
        return jpaRepository.countDeletedByUserIdAndClientKey(userId, clientKey) > 0;
    }

    @Override
    public void deleteAllByUserId(Long userId) {
        jpaRepository.deleteAllByUserId(userId);
    }
}

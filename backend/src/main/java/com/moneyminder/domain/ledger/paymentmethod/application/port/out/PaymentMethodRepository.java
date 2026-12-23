package com.moneyminder.domain.ledger.paymentmethod.application.port.out;

import com.moneyminder.domain.ledger.paymentmethod.domain.PaymentMethod;
import java.util.List;
import java.util.Optional;

public interface PaymentMethodRepository {

    PaymentMethod save(PaymentMethod paymentMethod);

    void delete(PaymentMethod paymentMethod);

    void deleteAllInBatch();

    PaymentMethod getById(Long id);

    Optional<PaymentMethod> findById(Long id);

    List<PaymentMethod> findByUserId(Long userId);

    boolean existsByIdAndUserId(Long id, Long userId);

    Optional<PaymentMethod> findByUserIdAndCaptureAlias(Long userId, String captureAlias);

    Optional<PaymentMethod> findByUserIdAndClientKey(Long userId, String clientKey);

    boolean existsDeletedByUserIdAndClientKey(Long userId, String clientKey);

    void deleteAllByUserId(Long userId);
}

package com.moneyminder.domain.paymentmethod.adapter.out.persistence.repository;

import com.moneyminder.domain.paymentmethod.adapter.out.persistence.entity.PaymentMethodEntity;
import java.util.List;
import java.util.Optional;
import org.springframework.data.jpa.repository.JpaRepository;

public interface PaymentMethodJpaRepository extends JpaRepository<PaymentMethodEntity, Long> {

    List<PaymentMethodEntity> findByUserIdOrderBySortOrderAscIdAsc(Long userId);

    boolean existsByIdAndUserId(Long id, Long userId);

    Optional<PaymentMethodEntity> findByUserIdAndCaptureAlias(Long userId, String captureAlias);
}

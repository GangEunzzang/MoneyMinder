package com.moneyminder.domain.sharing.share.application.port.out;

import com.moneyminder.domain.sharing.share.domain.AutoShareRule;
import java.util.List;
import java.util.Optional;

public interface AutoShareRuleRepository {

    AutoShareRule save(AutoShareRule rule);

    Optional<AutoShareRule> findByPaymentMethodId(Long paymentMethodId);

    List<AutoShareRule> findByGroupIdAndUserId(Long groupId, Long userId);

    int countByGroupIdAndUserId(Long groupId, Long userId);

    void deleteByPaymentMethodId(Long paymentMethodId);

    void deleteByGroupIdAndUserId(Long groupId, Long userId);

    void deleteByUserId(Long userId);
}

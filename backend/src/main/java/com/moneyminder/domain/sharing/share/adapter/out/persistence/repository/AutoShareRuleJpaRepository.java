package com.moneyminder.domain.sharing.share.adapter.out.persistence.repository;

import com.moneyminder.domain.sharing.share.adapter.out.persistence.entity.AutoShareRuleEntity;
import java.util.List;
import java.util.Optional;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

public interface AutoShareRuleJpaRepository extends JpaRepository<AutoShareRuleEntity, Long> {

    Optional<AutoShareRuleEntity> findByPaymentMethodId(Long paymentMethodId);

    List<AutoShareRuleEntity> findByGroupIdAndUserId(Long groupId, Long userId);

    int countByGroupIdAndUserId(Long groupId, Long userId);

    @Modifying(flushAutomatically = true, clearAutomatically = true)
    @Query("delete from AutoShareRuleEntity r where r.paymentMethodId = :paymentMethodId")
    void deleteByPaymentMethodId(@Param("paymentMethodId") Long paymentMethodId);

    @Modifying(flushAutomatically = true, clearAutomatically = true)
    @Query("delete from AutoShareRuleEntity r where r.groupId = :groupId and r.userId = :userId")
    void deleteByGroupIdAndUserId(@Param("groupId") Long groupId, @Param("userId") Long userId);

    @Modifying(flushAutomatically = true, clearAutomatically = true)
    @Query("delete from AutoShareRuleEntity r where r.userId = :userId")
    void deleteByUserId(@Param("userId") Long userId);
}

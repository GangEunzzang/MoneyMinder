package com.moneyminder.domain.invest.plan.adapter.out.persistence.repository;

import com.moneyminder.domain.invest.plan.adapter.out.persistence.entity.SavingsPlanEntity;
import jakarta.persistence.LockModeType;
import java.util.Optional;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Lock;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

public interface SavingsPlanJpaRepository extends JpaRepository<SavingsPlanEntity, Long> {

    Optional<SavingsPlanEntity> findByUserId(Long userId);

    @Lock(LockModeType.PESSIMISTIC_WRITE)
    @Query("select p from SavingsPlanEntity p where p.userId = :userId")
    Optional<SavingsPlanEntity> findByUserIdForUpdate(@Param("userId") Long userId);

    @Modifying(flushAutomatically = true, clearAutomatically = true)
    @Query(value = "delete from savings_plan where user_id = :userId", nativeQuery = true)
    void deleteAllByUserId(@Param("userId") Long userId);
}

package com.moneyminder.domain.invest.profile.adapter.out.persistence.repository;

import com.moneyminder.domain.invest.profile.adapter.out.persistence.entity.InvestProfileEntity;
import jakarta.persistence.LockModeType;
import java.util.Optional;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Lock;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

public interface InvestProfileJpaRepository extends JpaRepository<InvestProfileEntity, Long> {

    Optional<InvestProfileEntity> findByUserId(Long userId);

    @Lock(LockModeType.PESSIMISTIC_WRITE)
    @Query("select p from InvestProfileEntity p where p.userId = :userId")
    Optional<InvestProfileEntity> findByUserIdForUpdate(@Param("userId") Long userId);

    @Modifying(flushAutomatically = true, clearAutomatically = true)
    @Query(value = "delete from invest_profile where user_id = :userId", nativeQuery = true)
    void deleteAllByUserId(@Param("userId") Long userId);
}

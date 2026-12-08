package com.moneyminder.domain.account.auth.adapter.out.persistence.jpa.repository;

import com.moneyminder.domain.account.auth.adapter.out.persistence.jpa.entity.AppleCredentialEntity;
import java.util.Optional;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

public interface AppleCredentialJpaRepository extends JpaRepository<AppleCredentialEntity, Long> {

    Optional<AppleCredentialEntity> findByUserId(Long userId);

    @Modifying(flushAutomatically = true, clearAutomatically = true)
    @Query(value = "delete from apple_credential where user_id = :userId", nativeQuery = true)
    void deleteByUserId(@Param("userId") Long userId);
}

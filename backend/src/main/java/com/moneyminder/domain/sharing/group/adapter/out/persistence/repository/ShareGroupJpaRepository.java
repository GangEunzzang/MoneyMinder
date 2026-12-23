package com.moneyminder.domain.sharing.group.adapter.out.persistence.repository;

import com.moneyminder.domain.sharing.group.adapter.out.persistence.entity.ShareGroupEntity;
import jakarta.persistence.LockModeType;
import java.util.Optional;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Lock;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

public interface ShareGroupJpaRepository extends JpaRepository<ShareGroupEntity, Long> {

    @Lock(LockModeType.PESSIMISTIC_WRITE)
    @Query("select g from ShareGroupEntity g where g.id = :id")
    Optional<ShareGroupEntity> findByIdForUpdate(@Param("id") Long id);

    Optional<ShareGroupEntity> findByCreatedByAndRequestKey(Long createdBy, String requestKey);
}

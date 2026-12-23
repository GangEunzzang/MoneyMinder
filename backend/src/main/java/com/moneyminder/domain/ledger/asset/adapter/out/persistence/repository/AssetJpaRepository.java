package com.moneyminder.domain.ledger.asset.adapter.out.persistence.repository;

import com.moneyminder.domain.ledger.asset.adapter.out.persistence.entity.AssetEntity;
import java.util.Collection;
import java.util.List;
import java.util.Optional;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

public interface AssetJpaRepository extends JpaRepository<AssetEntity, Long> {

    List<AssetEntity> findByUserIdOrderByIdAsc(Long userId);

    List<AssetEntity> findByIdIn(Collection<Long> ids);

    Optional<AssetEntity> findByUserIdAndClientKey(Long userId, String clientKey);

    @Query(value = "select count(*) from asset where user_id = :userId and client_key = :clientKey"
            + " and is_deleted = true", nativeQuery = true)
    long countDeletedByUserIdAndClientKey(@Param("userId") Long userId, @Param("clientKey") String clientKey);

    // 소프트 삭제 행까지 지운다. 엔티티 삭제는 is_deleted 만 바꾼다
    @Modifying(flushAutomatically = true, clearAutomatically = true)
    @Query(value = "delete from asset where user_id = :userId", nativeQuery = true)
    void deleteAllByUserId(@Param("userId") Long userId);
}

package com.moneyminder.domain.sharing.share.adapter.out.persistence.repository;

import com.moneyminder.domain.sharing.share.adapter.out.persistence.entity.AssetShareEntity;
import java.util.List;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

public interface AssetShareJpaRepository extends JpaRepository<AssetShareEntity, Long> {

    boolean existsByAssetIdAndGroupId(Long assetId, Long groupId);

    List<AssetShareEntity> findByAssetId(Long assetId);

    List<AssetShareEntity> findByGroupId(Long groupId);

    List<AssetShareEntity> findByUserId(Long userId);

    int countByGroupIdAndUserId(Long groupId, Long userId);

    @Modifying(flushAutomatically = true, clearAutomatically = true)
    @Query("delete from AssetShareEntity s where s.assetId = :assetId and s.groupId = :groupId")
    void deleteByAssetIdAndGroupId(@Param("assetId") Long assetId, @Param("groupId") Long groupId);

    @Modifying(flushAutomatically = true, clearAutomatically = true)
    @Query("delete from AssetShareEntity s where s.assetId = :assetId")
    void deleteByAssetId(@Param("assetId") Long assetId);

    @Modifying(flushAutomatically = true, clearAutomatically = true)
    @Query("delete from AssetShareEntity s where s.groupId = :groupId and s.userId = :userId")
    void deleteByGroupIdAndUserId(@Param("groupId") Long groupId, @Param("userId") Long userId);

    @Modifying(flushAutomatically = true, clearAutomatically = true)
    @Query("delete from AssetShareEntity s where s.userId = :userId")
    void deleteByUserId(@Param("userId") Long userId);
}

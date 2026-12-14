package com.moneyminder.domain.sharing.share.application.port.out;

import com.moneyminder.domain.sharing.share.domain.AssetShare;
import java.util.List;

public interface AssetShareRepository {

    AssetShare save(AssetShare share);

    boolean existsByAssetIdAndGroupId(Long assetId, Long groupId);

    List<AssetShare> findByAssetId(Long assetId);

    List<AssetShare> findByGroupId(Long groupId);

    List<AssetShare> findByUserId(Long userId);

    int countByGroupIdAndUserId(Long groupId, Long userId);

    void deleteByAssetIdAndGroupId(Long assetId, Long groupId);

    void deleteByAssetId(Long assetId);

    void deleteByGroupIdAndUserId(Long groupId, Long userId);

    void deleteByUserId(Long userId);
}

package com.moneyminder.domain.sharing.share.adapter.out.persistence.repository;

import com.moneyminder.domain.sharing.share.adapter.out.persistence.entity.AssetShareEntity;
import com.moneyminder.domain.sharing.share.application.port.out.AssetShareRepository;
import com.moneyminder.domain.sharing.share.domain.AssetShare;
import java.util.List;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Repository;

@RequiredArgsConstructor
@Repository
public class AssetShareRepositoryImpl implements AssetShareRepository {

    private final AssetShareJpaRepository jpaRepository;

    @Override
    public AssetShare save(AssetShare share) {
        return jpaRepository.save(AssetShareEntity.from(share)).toDomain();
    }

    @Override
    public boolean existsByAssetIdAndGroupId(Long assetId, Long groupId) {
        return jpaRepository.existsByAssetIdAndGroupId(assetId, groupId);
    }

    @Override
    public List<AssetShare> findByAssetId(Long assetId) {
        return toDomains(jpaRepository.findByAssetId(assetId));
    }

    @Override
    public List<AssetShare> findByGroupId(Long groupId) {
        return toDomains(jpaRepository.findByGroupId(groupId));
    }

    @Override
    public List<AssetShare> findByUserId(Long userId) {
        return toDomains(jpaRepository.findByUserId(userId));
    }

    @Override
    public int countByGroupIdAndUserId(Long groupId, Long userId) {
        return jpaRepository.countByGroupIdAndUserId(groupId, userId);
    }

    @Override
    public void deleteByAssetIdAndGroupId(Long assetId, Long groupId) {
        jpaRepository.deleteByAssetIdAndGroupId(assetId, groupId);
    }

    @Override
    public void deleteByAssetId(Long assetId) {
        jpaRepository.deleteByAssetId(assetId);
    }

    @Override
    public void deleteByGroupIdAndUserId(Long groupId, Long userId) {
        jpaRepository.deleteByGroupIdAndUserId(groupId, userId);
    }

    @Override
    public void deleteByUserId(Long userId) {
        jpaRepository.deleteByUserId(userId);
    }

    private static List<AssetShare> toDomains(List<AssetShareEntity> entities) {
        return entities.stream()
                .map(AssetShareEntity::toDomain)
                .toList();
    }
}

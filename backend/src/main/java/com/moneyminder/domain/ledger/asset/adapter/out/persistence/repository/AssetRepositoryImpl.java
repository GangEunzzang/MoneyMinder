package com.moneyminder.domain.ledger.asset.adapter.out.persistence.repository;

import com.moneyminder.domain.ledger.asset.adapter.out.persistence.entity.AssetEntity;
import com.moneyminder.domain.ledger.asset.application.port.out.AssetRepository;
import com.moneyminder.domain.ledger.asset.domain.Asset;
import com.moneyminder.global.exception.BaseException;
import com.moneyminder.global.exception.ResultCode;
import java.util.Collection;
import java.util.List;
import java.util.Optional;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Repository;

@RequiredArgsConstructor
@Repository
public class AssetRepositoryImpl implements AssetRepository {

    private final AssetJpaRepository jpaRepository;

    @Override
    public Asset save(Asset asset) {
        if (asset.getId() == null) {
            return jpaRepository.save(AssetEntity.from(asset)).toDomain();
        }

        AssetEntity entity = jpaRepository.getReferenceById(asset.getId());
        entity.update(asset);

        return entity.toDomain();
    }

    @Override
    public void delete(Asset asset) {
        jpaRepository.deleteById(asset.getId());
    }

    @Override
    public Asset getById(Long id) {
        return jpaRepository.findById(id)
                .map(AssetEntity::toDomain)
                .orElseThrow(() -> new BaseException(ResultCode.ASSET_NOT_FOUND));
    }

    @Override
    public List<Asset> findByUserId(Long userId) {
        return jpaRepository.findByUserIdOrderByIdAsc(userId).stream()
                .map(AssetEntity::toDomain)
                .toList();
    }

    @Override
    public List<Asset> findByIds(Collection<Long> ids) {
        if (ids.isEmpty()) {
            return List.of();
        }

        return jpaRepository.findByIdIn(ids).stream()
                .map(AssetEntity::toDomain)
                .toList();
    }

    @Override
    public Optional<Asset> findByUserIdAndClientKey(Long userId, String clientKey) {
        return jpaRepository.findByUserIdAndClientKey(userId, clientKey).map(AssetEntity::toDomain);
    }

    @Override
    public boolean existsDeletedByUserIdAndClientKey(Long userId, String clientKey) {
        return jpaRepository.countDeletedByUserIdAndClientKey(userId, clientKey) > 0;
    }

    @Override
    public void deleteAllByUserId(Long userId) {
        jpaRepository.deleteAllByUserId(userId);
    }
}

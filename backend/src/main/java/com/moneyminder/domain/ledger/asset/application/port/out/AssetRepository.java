package com.moneyminder.domain.ledger.asset.application.port.out;

import com.moneyminder.domain.ledger.asset.domain.Asset;
import java.util.Collection;
import java.util.List;
import java.util.Optional;

public interface AssetRepository {

    Asset save(Asset asset);

    void delete(Asset asset);

    Asset getById(Long id);

    List<Asset> findByUserId(Long userId);

    List<Asset> findByIds(Collection<Long> ids);

    Optional<Asset> findByUserIdAndClientKey(Long userId, String clientKey);

    boolean existsDeletedByUserIdAndClientKey(Long userId, String clientKey);

    void deleteAllByUserId(Long userId);
}

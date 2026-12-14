package com.moneyminder.domain.ledger.asset.application.port.out;

import com.moneyminder.domain.ledger.asset.domain.Asset;
import java.util.Collection;
import java.util.List;

public interface AssetRepository {

    Asset save(Asset asset);

    void delete(Asset asset);

    Asset getById(Long id);

    List<Asset> findByUserId(Long userId);

    List<Asset> findByIds(Collection<Long> ids);

    void deleteAllByUserId(Long userId);
}

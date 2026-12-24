package com.moneyminder.domain.sharing.share.application.port.out;

import com.moneyminder.domain.sharing.share.domain.ShareableAsset;
import com.moneyminder.domain.sharing.share.domain.SharedAssetView;
import java.util.Collection;
import java.util.List;

public interface LedgerAssetReader {

    ShareableAsset getOwned(Long assetId, Long userId);

    List<SharedAssetView> findViews(Collection<Long> assetIds);
}

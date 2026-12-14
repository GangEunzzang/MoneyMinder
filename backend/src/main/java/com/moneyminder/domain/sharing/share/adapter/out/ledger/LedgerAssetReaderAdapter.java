package com.moneyminder.domain.sharing.share.adapter.out.ledger;

import com.moneyminder.domain.ledger.asset.application.port.in.AssetQuery;
import com.moneyminder.domain.ledger.asset.application.port.in.dto.request.AssetServiceOwnerReq;
import com.moneyminder.domain.ledger.asset.application.port.in.dto.response.AssetRes;
import com.moneyminder.domain.sharing.share.application.port.out.LedgerAssetReader;
import com.moneyminder.domain.sharing.share.application.port.out.SharedAssetView;
import com.moneyminder.domain.sharing.share.domain.ShareableAsset;
import java.util.Collection;
import java.util.List;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Component;

@RequiredArgsConstructor
@Component
public class LedgerAssetReaderAdapter implements LedgerAssetReader {

    private final AssetQuery assetQuery;

    @Override
    public ShareableAsset getOwned(Long assetId, Long userId) {
        AssetRes asset = assetQuery.getById(AssetServiceOwnerReq.builder()
                .assetId(assetId)
                .userId(userId)
                .build());

        return new ShareableAsset(asset.assetId(), userId);
    }

    @Override
    public List<SharedAssetView> findViews(Collection<Long> assetIds) {
        return assetQuery.findByIds(assetIds).stream()
                .map(asset -> SharedAssetView.builder()
                        .assetId(asset.assetId())
                        .userId(asset.userId())
                        .name(asset.name())
                        .amount(asset.amount())
                        .asOf(asset.asOf())
                        .kind(asset.kind())
                        .build())
                .toList();
    }
}

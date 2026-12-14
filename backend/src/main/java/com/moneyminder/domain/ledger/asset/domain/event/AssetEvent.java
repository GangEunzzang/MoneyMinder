package com.moneyminder.domain.ledger.asset.domain.event;

import com.moneyminder.domain.ledger.asset.domain.Asset;

public sealed interface AssetEvent {

    Long assetId();

    record Deleted(
            Long assetId,
            Long userId
    ) implements AssetEvent {

        public static Deleted from(Asset asset) {
            return new Deleted(asset.getId(), asset.getUserId());
        }
    }
}

package com.moneyminder.domain.sharing.share.domain;

import org.springframework.util.Assert;

public record ShareableAsset(
        Long assetId,
        Long userId
) {

    public ShareableAsset {
        Assert.notNull(assetId, "assetId must not be null");
        Assert.notNull(userId, "userId must not be null");
    }
}

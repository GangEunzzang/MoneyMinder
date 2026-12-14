package com.moneyminder.domain.sharing.share.domain;

import lombok.Builder;
import lombok.Getter;
import org.springframework.util.Assert;

@Getter
public class AssetShare {

    private final Long id;
    private final Long assetId;
    private final Long groupId;
    private final Long userId;

    @Builder
    private AssetShare(Long id, Long assetId, Long groupId, Long userId) {
        Assert.notNull(assetId, "assetId must not be null");
        Assert.notNull(groupId, "groupId must not be null");
        Assert.notNull(userId, "userId must not be null");

        this.id = id;
        this.assetId = assetId;
        this.groupId = groupId;
        this.userId = userId;
    }

    public static AssetShare of(ShareableAsset asset, Long groupId) {
        return AssetShare.builder()
                .assetId(asset.assetId())
                .groupId(groupId)
                .userId(asset.userId())
                .build();
    }
}

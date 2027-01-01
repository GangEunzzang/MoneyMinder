package com.moneyminder.domain.sharing.share.application.port.in.dto.response;

import java.util.List;

public record MyAssetShareRes(
        Long assetId,
        List<Long> groupIds
) {

    public MyAssetShareRes {
        groupIds = List.copyOf(groupIds);
    }

    public static MyAssetShareRes of(Long assetId, List<Long> groupIds) {
        return new MyAssetShareRes(assetId, groupIds.stream().sorted().toList());
    }
}

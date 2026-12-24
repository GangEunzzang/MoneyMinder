package com.moneyminder.domain.sharing.share.application.port.in.dto.response;

import com.moneyminder.domain.sharing.share.domain.MyGroup;
import com.moneyminder.domain.sharing.share.domain.SharingGroup;

public record AssetShareStateRes(
        Long groupId,
        String groupName,
        boolean shared
) {

    public static AssetShareStateRes shared(SharingGroup group) {
        return new AssetShareStateRes(group.groupId(), group.name(), true);
    }

    public static AssetShareStateRes of(MyGroup group, boolean shared) {
        return new AssetShareStateRes(group.groupId(), group.name(), shared);
    }
}

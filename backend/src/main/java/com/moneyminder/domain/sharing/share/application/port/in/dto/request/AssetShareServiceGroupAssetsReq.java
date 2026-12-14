package com.moneyminder.domain.sharing.share.application.port.in.dto.request;

import java.util.Set;
import lombok.Builder;

/**
 * 멤버 확인은 부르는 쪽이 이미 끝냈다. memberIds 는 그 확인에서 받은 지금 멤버들이다.
 */
@Builder
public record AssetShareServiceGroupAssetsReq(
        Long groupId,
        Set<Long> memberIds
) {

    public AssetShareServiceGroupAssetsReq {
        memberIds = Set.copyOf(memberIds);
    }
}

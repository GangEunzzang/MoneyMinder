package com.moneyminder.domain.sharing.group.application.port.in.dto.request;

import lombok.Builder;

@Builder
public record ShareGroupServiceMemberRemoveReq(
        Long groupId,
        Long requesterId,
        Long targetUserId
) {

    public boolean isLeaving() {
        return requesterId.equals(targetUserId);
    }
}

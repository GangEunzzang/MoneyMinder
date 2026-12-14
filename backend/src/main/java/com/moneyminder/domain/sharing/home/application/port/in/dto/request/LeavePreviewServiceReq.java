package com.moneyminder.domain.sharing.home.application.port.in.dto.request;

import lombok.Builder;

@Builder
public record LeavePreviewServiceReq(
        Long groupId,
        Long requesterId,
        Long targetUserId
) {

    public boolean isSelf() {
        return requesterId.equals(targetUserId);
    }
}

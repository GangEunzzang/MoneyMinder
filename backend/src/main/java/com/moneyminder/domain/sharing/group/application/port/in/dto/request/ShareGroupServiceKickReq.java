package com.moneyminder.domain.sharing.group.application.port.in.dto.request;

import lombok.Builder;

@Builder
public record ShareGroupServiceKickReq(
        Long groupId,
        Long adminId,
        Long targetUserId
) {

}

package com.moneyminder.domain.sharing.group.application.port.in.dto.request;

import lombok.Builder;

@Builder
public record ShareGroupServiceLeaveReq(
        Long groupId,
        Long userId
) {

}

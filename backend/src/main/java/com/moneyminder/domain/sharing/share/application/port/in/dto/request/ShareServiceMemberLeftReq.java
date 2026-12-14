package com.moneyminder.domain.sharing.share.application.port.in.dto.request;

import lombok.Builder;

@Builder
public record ShareServiceMemberLeftReq(
        Long groupId,
        Long userId
) {

}

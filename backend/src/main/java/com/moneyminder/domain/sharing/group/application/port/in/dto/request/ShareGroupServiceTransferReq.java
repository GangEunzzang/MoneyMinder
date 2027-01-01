package com.moneyminder.domain.sharing.group.application.port.in.dto.request;

import lombok.Builder;

@Builder
public record ShareGroupServiceTransferReq(
        Long userId,
        String ticket
) {

    @Override
    public String toString() {
        return "ShareGroupServiceTransferReq[userId=" + userId + ", ticket=****]";
    }
}

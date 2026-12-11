package com.moneyminder.domain.sharing.group.application.port.in.dto.request;

import com.moneyminder.domain.sharing.group.domain.ShareGroup;
import lombok.Builder;

@Builder
public record ShareGroupServiceCreateReq(
        Long userId,
        String name
) {

    public ShareGroup toDomain() {
        return ShareGroup.create(name, userId);
    }
}

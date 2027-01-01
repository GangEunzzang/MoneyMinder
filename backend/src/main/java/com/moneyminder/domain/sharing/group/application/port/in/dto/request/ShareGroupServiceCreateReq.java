package com.moneyminder.domain.sharing.group.application.port.in.dto.request;

import com.moneyminder.domain.sharing.group.domain.ShareGroup;
import java.time.LocalDateTime;
import lombok.Builder;

@Builder
public record ShareGroupServiceCreateReq(
        Long userId,
        String name,
        String requestKey
) {

    public ShareGroup toDomain(LocalDateTime now) {
        return ShareGroup.create(name, userId, requestKey, now);
    }
}

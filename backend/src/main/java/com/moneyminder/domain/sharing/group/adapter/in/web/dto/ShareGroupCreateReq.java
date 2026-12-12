package com.moneyminder.domain.sharing.group.adapter.in.web.dto;

import com.moneyminder.domain.sharing.group.application.port.in.dto.request.ShareGroupServiceCreateReq;
import com.moneyminder.domain.sharing.group.domain.ShareGroup;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;

public record ShareGroupCreateReq(

        @NotBlank
        @Size(max = ShareGroup.MAX_NAME_LENGTH)
        String name
) {

    public ShareGroupServiceCreateReq toService(Long userId) {
        return ShareGroupServiceCreateReq.builder()
                .userId(userId)
                .name(name)
                .build();
    }
}

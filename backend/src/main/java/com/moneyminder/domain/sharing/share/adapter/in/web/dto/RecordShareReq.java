package com.moneyminder.domain.sharing.share.adapter.in.web.dto;

import com.moneyminder.domain.sharing.share.application.port.in.dto.request.RecordShareServiceShareReq;
import jakarta.validation.constraints.NotNull;

public record RecordShareReq(

        @NotNull
        Long groupId
) {

    public RecordShareServiceShareReq toService(Long accountId, Long userId) {
        return RecordShareServiceShareReq.builder()
                .accountId(accountId)
                .userId(userId)
                .groupId(groupId)
                .build();
    }
}

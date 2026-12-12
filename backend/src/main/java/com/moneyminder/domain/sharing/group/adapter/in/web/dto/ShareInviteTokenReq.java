package com.moneyminder.domain.sharing.group.adapter.in.web.dto;

import com.moneyminder.domain.sharing.group.application.port.in.dto.request.ShareInviteServiceTokenReq;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;

public record ShareInviteTokenReq(

        @NotBlank
        @Size(max = 100)
        String token
) {

    public ShareInviteServiceTokenReq toService(Long userId) {
        return ShareInviteServiceTokenReq.builder()
                .userId(userId)
                .token(token)
                .build();
    }

    @Override
    public String toString() {
        return "ShareInviteTokenReq[token=****]";
    }
}

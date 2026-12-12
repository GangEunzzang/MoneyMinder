package com.moneyminder.domain.sharing.group.application.port.in.dto.request;

import com.moneyminder.domain.sharing.group.domain.InviteToken;
import lombok.Builder;

@Builder
public record ShareInviteServiceTokenReq(
        Long userId,
        String token
) {

    public InviteToken toToken() {
        return InviteToken.of(token);
    }

    @Override
    public String toString() {
        return "ShareInviteServiceTokenReq[userId=" + userId + ", token=****]";
    }
}

package com.moneyminder.domain.sharing.group.application.port.in.dto.response;

import com.moneyminder.domain.sharing.group.domain.InviteToken;
import com.moneyminder.domain.sharing.group.domain.ShareGroupInvite;
import java.time.LocalDateTime;
import lombok.Builder;

@Builder
public record ShareInviteRes(
        Long inviteId,
        String token,
        LocalDateTime expiresAt
) {

    public static ShareInviteRes of(ShareGroupInvite invite, InviteToken token) {
        return ShareInviteRes.builder()
                .inviteId(invite.getId())
                .token(token.raw())
                .expiresAt(invite.getExpiresAt())
                .build();
    }

    @Override
    public String toString() {
        return "ShareInviteRes[inviteId=" + inviteId + ", token=****, expiresAt=" + expiresAt + "]";
    }
}

package com.moneyminder.domain.sharing.group.application.port.in.dto.response;

import com.moneyminder.domain.sharing.group.domain.ShareGroup;
import com.moneyminder.domain.sharing.group.domain.ShareGroupInvite;
import java.time.LocalDateTime;
import lombok.Builder;

@Builder
public record ShareInvitePreviewRes(
        Long groupId,
        String groupName,
        int memberCount,
        boolean alreadyMember,
        boolean full,
        LocalDateTime expiresAt
) {

    public static ShareInvitePreviewRes of(ShareGroup group, ShareGroupInvite invite, Long viewerId) {
        return ShareInvitePreviewRes.builder()
                .groupId(group.getId())
                .groupName(group.getName())
                .memberCount(group.memberCount())
                .alreadyMember(group.findMember(viewerId).isPresent())
                .full(group.isFull())
                .expiresAt(invite.getExpiresAt())
                .build();
    }
}

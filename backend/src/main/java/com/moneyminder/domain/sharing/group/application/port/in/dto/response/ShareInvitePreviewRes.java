package com.moneyminder.domain.sharing.group.application.port.in.dto.response;

import com.moneyminder.domain.sharing.group.application.port.out.MemberProfile;
import com.moneyminder.domain.sharing.group.domain.ShareGroup;
import com.moneyminder.domain.sharing.group.domain.ShareGroupInvite;
import java.time.LocalDateTime;
import java.util.Map;
import lombok.Builder;

@Builder
public record ShareInvitePreviewRes(
        Long groupId,
        String groupName,
        int memberCount,
        boolean alreadyMember,
        boolean full,
        LocalDateTime expiresAt,
        String inviterName
) {

    public static ShareInvitePreviewRes of(ShareGroup group, ShareGroupInvite invite, Long viewerId,
            Map<Long, MemberProfile> profiles) {
        return ShareInvitePreviewRes.builder()
                .groupId(group.getId())
                .groupName(group.getName())
                .memberCount(group.memberCount())
                .alreadyMember(group.findMember(viewerId).isPresent())
                .full(group.isFull())
                .expiresAt(invite.getExpiresAt())
                .inviterName(inviterName(group, invite, profiles))
                .build();
    }

    // 링크를 만든 사람이 그룹을 떠났으면 이름을 싣지 않는다. 없는 사람이 초대한 것처럼 보이면 안 된다
    private static String inviterName(ShareGroup group, ShareGroupInvite invite, Map<Long, MemberProfile> profiles) {
        return group.findMember(invite.getCreatedBy())
                .map(inviter -> inviter.displayName(MemberProfile.of(profiles, inviter.getUserId()).nickname()))
                .orElse(null);
    }
}

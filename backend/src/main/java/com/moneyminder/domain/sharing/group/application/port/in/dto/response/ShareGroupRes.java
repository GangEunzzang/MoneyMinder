package com.moneyminder.domain.sharing.group.application.port.in.dto.response;

import com.moneyminder.domain.sharing.group.domain.ShareGroup;
import com.moneyminder.domain.sharing.group.domain.ShareGroupMember;
import com.moneyminder.domain.sharing.group.domain.type.ShareGroupRole;
import lombok.Builder;

@Builder
public record ShareGroupRes(
        Long groupId,
        String name,
        int memberCount,
        ShareGroupRole myRole
) {

    public static ShareGroupRes of(ShareGroup group, int memberCount, ShareGroupMember me) {
        return ShareGroupRes.builder()
                .groupId(group.getId())
                .name(group.getName())
                .memberCount(memberCount)
                .myRole(me.getRole())
                .build();
    }
}

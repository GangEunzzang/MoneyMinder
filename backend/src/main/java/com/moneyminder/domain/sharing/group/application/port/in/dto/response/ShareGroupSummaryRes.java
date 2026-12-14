package com.moneyminder.domain.sharing.group.application.port.in.dto.response;

import com.moneyminder.domain.sharing.group.application.port.out.MemberProfile;
import com.moneyminder.domain.sharing.group.domain.ShareGroup;
import com.moneyminder.domain.sharing.group.domain.ShareGroupMember;
import com.moneyminder.domain.sharing.group.domain.type.ShareGroupRole;
import java.util.List;
import java.util.Map;
import lombok.Builder;

@Builder
public record ShareGroupSummaryRes(
        Long groupId,
        String name,
        int memberCount,
        ShareGroupRole myRole,
        List<ShareGroupMemberRes> members
) {

    public static ShareGroupSummaryRes of(ShareGroup group, ShareGroupMember me, Map<Long, MemberProfile> profiles) {
        return ShareGroupSummaryRes.builder()
                .groupId(group.getId())
                .name(group.getName())
                .memberCount(group.memberCount())
                .myRole(me.getRole())
                .members(ShareGroupMemberRes.listOf(group, profiles))
                .build();
    }
}

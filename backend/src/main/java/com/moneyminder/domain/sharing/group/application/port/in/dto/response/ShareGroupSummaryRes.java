package com.moneyminder.domain.sharing.group.application.port.in.dto.response;

import com.moneyminder.domain.sharing.group.domain.ShareGroup;
import com.moneyminder.domain.sharing.group.domain.ShareGroupMember;
import com.moneyminder.domain.sharing.group.domain.ShareGroupMembers;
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

    public static ShareGroupSummaryRes of(ShareGroup group, ShareGroupMembers members, ShareGroupMember me,
            Map<Long, String> nicknames) {
        return ShareGroupSummaryRes.builder()
                .groupId(group.getId())
                .name(group.getName())
                .memberCount(members.size())
                .myRole(me.getRole())
                .members(members.list().stream()
                        .map(member -> ShareGroupMemberRes.of(member, nicknames))
                        .toList())
                .build();
    }
}

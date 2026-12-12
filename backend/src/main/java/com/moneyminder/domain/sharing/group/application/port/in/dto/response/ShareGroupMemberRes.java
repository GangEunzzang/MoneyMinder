package com.moneyminder.domain.sharing.group.application.port.in.dto.response;

import com.moneyminder.domain.sharing.group.domain.ShareGroup;
import com.moneyminder.domain.sharing.group.domain.ShareGroupMember;
import com.moneyminder.domain.sharing.group.domain.type.ShareGroupRole;
import java.time.LocalDateTime;
import java.util.List;
import java.util.Map;
import lombok.Builder;

@Builder
public record ShareGroupMemberRes(
        Long userId,
        String nickname,
        ShareGroupRole role,
        LocalDateTime joinedAt
) {

    public static ShareGroupMemberRes of(ShareGroupMember member, Map<Long, String> nicknames) {
        return ShareGroupMemberRes.builder()
                .userId(member.getUserId())
                .nickname(member.displayName(nicknames.get(member.getUserId())))
                .role(member.getRole())
                .joinedAt(member.getJoinedAt())
                .build();
    }

    public static List<ShareGroupMemberRes> listOf(ShareGroup group, Map<Long, String> nicknames) {
        return group.getMembers().stream()
                .map(member -> of(member, nicknames))
                .toList();
    }
}

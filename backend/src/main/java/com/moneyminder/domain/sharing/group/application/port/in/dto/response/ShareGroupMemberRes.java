package com.moneyminder.domain.sharing.group.application.port.in.dto.response;

import com.moneyminder.domain.sharing.group.application.port.out.MemberProfile;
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
        LocalDateTime joinedAt,
        boolean guest
) {

    public static ShareGroupMemberRes of(ShareGroupMember member, Map<Long, MemberProfile> profiles) {
        MemberProfile profile = MemberProfile.of(profiles, member.getUserId());

        return ShareGroupMemberRes.builder()
                .userId(member.getUserId())
                .nickname(member.displayName(profile.nickname()))
                .role(member.getRole())
                .joinedAt(member.getJoinedAt())
                .guest(profile.guest())
                .build();
    }

    public static List<ShareGroupMemberRes> listOf(ShareGroup group, Map<Long, MemberProfile> profiles) {
        return group.getMembers().stream()
                .map(member -> of(member, profiles))
                .toList();
    }
}

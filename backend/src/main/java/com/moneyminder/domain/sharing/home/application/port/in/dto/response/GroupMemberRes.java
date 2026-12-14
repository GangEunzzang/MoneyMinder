package com.moneyminder.domain.sharing.home.application.port.in.dto.response;

import com.moneyminder.domain.sharing.home.application.port.out.HomeGroup;

public record GroupMemberRes(
        Long userId,
        String nickname,
        String role,
        boolean guest
) {

    public static GroupMemberRes from(HomeGroup.Member member) {
        return new GroupMemberRes(member.userId(), member.nickname(), member.role(), member.guest());
    }
}

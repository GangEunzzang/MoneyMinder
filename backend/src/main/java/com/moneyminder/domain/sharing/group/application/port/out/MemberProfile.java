package com.moneyminder.domain.sharing.group.application.port.out;

import java.util.Map;

public record MemberProfile(
        String nickname,
        boolean guest
) {

    private static final MemberProfile UNKNOWN = new MemberProfile(null, false);

    public static MemberProfile of(Map<Long, MemberProfile> profiles, Long userId) {
        return profiles.getOrDefault(userId, UNKNOWN);
    }
}

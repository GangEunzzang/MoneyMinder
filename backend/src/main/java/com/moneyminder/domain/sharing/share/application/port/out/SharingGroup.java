package com.moneyminder.domain.sharing.share.application.port.out;

import java.util.Map;

public record SharingGroup(
        Long groupId,
        String name,
        Map<Long, String> memberNames
) {

    public SharingGroup {
        memberNames = Map.copyOf(memberNames);
    }

    public boolean hasMember(Long userId) {
        return memberNames.containsKey(userId);
    }

    public String nameOf(Long userId) {
        return memberNames.get(userId);
    }
}

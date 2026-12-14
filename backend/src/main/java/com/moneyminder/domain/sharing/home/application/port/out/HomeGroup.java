package com.moneyminder.domain.sharing.home.application.port.out;

import java.util.List;

public record HomeGroup(
        Long groupId,
        String name,
        String myRole,
        List<Member> members
) {

    public HomeGroup {
        members = List.copyOf(members);
    }

    public record Member(
            Long userId,
            String nickname,
            String role
    ) {

    }
}

package com.moneyminder.domain.sharing.home.domain;

import java.util.List;
import java.util.Optional;
import java.util.Set;
import java.util.stream.Collectors;

public record HomeGroup(
        Long groupId,
        String name,
        String myRole,
        List<Member> members
) {

    public HomeGroup {
        members = List.copyOf(members);
    }

    public Set<Long> memberIds() {
        return members.stream().map(Member::userId).collect(Collectors.toSet());
    }

    public int seniorityOf(Long userId) {
        for (int i = 0; i < members.size(); i++) {
            if (members.get(i).userId().equals(userId)) {
                return i;
            }
        }

        return members.size();
    }

    public Optional<Member> findMember(Long userId) {
        return members.stream().filter(member -> member.userId().equals(userId)).findFirst();
    }

    public String nicknameOf(Long userId) {
        return members.stream()
                .filter(member -> member.userId().equals(userId))
                .map(Member::nickname)
                .findFirst()
                .orElse(null);
    }

    public record Member(
            Long userId,
            String nickname,
            String role,
            boolean guest
    ) {

    }
}

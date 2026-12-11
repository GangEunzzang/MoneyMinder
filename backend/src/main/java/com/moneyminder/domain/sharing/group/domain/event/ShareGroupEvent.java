package com.moneyminder.domain.sharing.group.domain.event;

import com.moneyminder.domain.sharing.group.domain.ShareGroupMember;

public sealed interface ShareGroupEvent {

    Long groupId();

    record MemberLeft(
            Long groupId,
            Long userId
    ) implements ShareGroupEvent {

        public static MemberLeft from(ShareGroupMember member) {
            return new MemberLeft(member.getGroupId(), member.getUserId());
        }
    }
}

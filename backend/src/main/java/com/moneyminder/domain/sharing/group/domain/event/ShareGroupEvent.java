package com.moneyminder.domain.sharing.group.domain.event;

import com.moneyminder.domain.sharing.group.domain.ShareGroup;
import com.moneyminder.domain.sharing.group.domain.ShareGroupMember;

public sealed interface ShareGroupEvent {

    Long groupId();

    record MemberLeft(
            Long groupId,
            Long userId
    ) implements ShareGroupEvent {

        public static MemberLeft of(ShareGroup group, ShareGroupMember member) {
            return new MemberLeft(group.getId(), member.getUserId());
        }
    }
}

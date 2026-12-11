package com.moneyminder.domain.sharing.group.application.port.out;

import com.moneyminder.domain.sharing.group.domain.ShareGroupMember;
import com.moneyminder.domain.sharing.group.domain.ShareGroupMembers;
import java.util.Collection;
import java.util.List;

public interface ShareGroupMemberRepository {

    ShareGroupMember save(ShareGroupMember member);

    void delete(ShareGroupMember member);

    ShareGroupMembers getMembers(Long groupId);

    ShareGroupMembers getMembersForUpdate(Long groupId);

    List<ShareGroupMember> findByUserId(Long userId);

    List<ShareGroupMember> findByGroupIds(Collection<Long> groupIds);
}

package com.moneyminder.domain.sharing.group.application.port.out;

import com.moneyminder.domain.sharing.group.domain.MyShareGroupRow;
import com.moneyminder.domain.sharing.group.domain.ShareGroup;
import java.util.List;
import java.util.Map;
import java.util.Optional;

public interface ShareGroupRepository {

    ShareGroup save(ShareGroup group);

    Optional<ShareGroup> find(Long groupId);

    Optional<ShareGroup> findForUpdate(Long groupId);

    Optional<ShareGroup> findByRequestKey(Long createdBy, String requestKey);

    List<MyShareGroupRow> findMyGroups(Long userId);

    List<Long> findGroupIdsOf(Long userId);

    Map<Long, List<Long>> findMemberIdsOfGroupsOf(Long userId);

    ShareGroup get(Long groupId);

    ShareGroup getForUpdate(Long groupId);
}

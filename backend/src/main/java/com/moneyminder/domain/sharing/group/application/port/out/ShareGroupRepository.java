package com.moneyminder.domain.sharing.group.application.port.out;

import com.moneyminder.domain.sharing.group.domain.ShareGroup;
import com.moneyminder.global.exception.BaseException;
import com.moneyminder.global.exception.ResultCode;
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

    default ShareGroup get(Long groupId) {
        return find(groupId).orElseThrow(() -> new BaseException(ResultCode.SHARE_GROUP_NOT_FOUND));
    }

    default ShareGroup getForUpdate(Long groupId) {
        return findForUpdate(groupId).orElseThrow(() -> new BaseException(ResultCode.SHARE_GROUP_NOT_FOUND));
    }
}

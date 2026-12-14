package com.moneyminder.domain.sharing.group.application.port.in;

import com.moneyminder.domain.sharing.group.application.port.in.dto.request.ShareGroupServiceReadReq;
import com.moneyminder.domain.sharing.group.application.port.in.dto.response.ShareGroupMemberIdsRes;
import com.moneyminder.domain.sharing.group.application.port.in.dto.response.ShareGroupMemberRes;
import com.moneyminder.domain.sharing.group.application.port.in.dto.response.ShareGroupRes;
import com.moneyminder.domain.sharing.group.application.port.in.dto.response.ShareGroupSummaryRes;
import java.util.List;
import java.util.Optional;

public interface ShareGroupQuery {

    List<ShareGroupRes> getMyGroups(Long userId);

    ShareGroupSummaryRes getSummary(ShareGroupServiceReadReq request);

    List<ShareGroupMemberRes> getMembers(ShareGroupServiceReadReq request);

    Optional<ShareGroupSummaryRes> findSummary(ShareGroupServiceReadReq request);

    boolean isMember(ShareGroupServiceReadReq request);

    void requireAdmin(ShareGroupServiceReadReq request);

    List<ShareGroupMemberIdsRes> getMyGroupMemberIds(Long userId);
}

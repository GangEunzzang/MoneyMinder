package com.moneyminder.domain.sharing.group.application.port.in;

import com.moneyminder.domain.sharing.group.application.port.in.dto.request.ShareGroupServiceReadReq;
import com.moneyminder.domain.sharing.group.application.port.in.dto.response.ShareGroupMemberRes;
import com.moneyminder.domain.sharing.group.application.port.in.dto.response.ShareGroupRes;
import com.moneyminder.domain.sharing.group.application.port.in.dto.response.ShareGroupSummaryRes;
import java.util.List;

public interface ShareGroupQuery {

    List<ShareGroupRes> getMyGroups(Long userId);

    ShareGroupSummaryRes getSummary(ShareGroupServiceReadReq request);

    List<ShareGroupMemberRes> getMembers(ShareGroupServiceReadReq request);
}

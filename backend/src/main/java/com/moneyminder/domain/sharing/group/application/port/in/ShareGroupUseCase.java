package com.moneyminder.domain.sharing.group.application.port.in;

import com.moneyminder.domain.sharing.group.application.port.in.dto.request.ShareGroupServiceCreateReq;
import com.moneyminder.domain.sharing.group.application.port.in.dto.request.ShareGroupServiceMemberRemoveReq;
import com.moneyminder.domain.sharing.group.application.port.in.dto.response.ShareGroupSummaryRes;

public interface ShareGroupUseCase {

    ShareGroupSummaryRes create(ShareGroupServiceCreateReq request);

    void removeMember(ShareGroupServiceMemberRemoveReq request);

    void leaveAllByUser(Long userId);
}

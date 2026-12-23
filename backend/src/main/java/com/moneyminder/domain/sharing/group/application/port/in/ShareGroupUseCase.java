package com.moneyminder.domain.sharing.group.application.port.in;

import com.moneyminder.domain.sharing.group.application.port.in.dto.request.ShareGroupServiceCreateReq;
import com.moneyminder.domain.sharing.group.application.port.in.dto.request.ShareGroupServiceKickReq;
import com.moneyminder.domain.sharing.group.application.port.in.dto.request.ShareGroupServiceLeaveReq;
import com.moneyminder.domain.sharing.group.application.port.in.dto.request.ShareGroupServiceTransferReq;
import com.moneyminder.domain.sharing.group.application.port.in.dto.request.ShareGroupServiceWithdrawReq;
import com.moneyminder.domain.sharing.group.application.port.in.dto.response.ShareGroupSummaryRes;

public interface ShareGroupUseCase {

    ShareGroupSummaryRes create(ShareGroupServiceCreateReq request);

    void leave(ShareGroupServiceLeaveReq request);

    void kick(ShareGroupServiceKickReq request);

    void withdraw(ShareGroupServiceWithdrawReq request);

    void transfer(ShareGroupServiceTransferReq request);
}

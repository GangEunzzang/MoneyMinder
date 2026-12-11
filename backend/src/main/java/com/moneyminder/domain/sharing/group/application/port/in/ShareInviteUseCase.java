package com.moneyminder.domain.sharing.group.application.port.in;

import com.moneyminder.domain.sharing.group.application.port.in.dto.request.ShareInviteServiceCreateReq;
import com.moneyminder.domain.sharing.group.application.port.in.dto.request.ShareInviteServiceRevokeReq;
import com.moneyminder.domain.sharing.group.application.port.in.dto.request.ShareInviteServiceTokenReq;
import com.moneyminder.domain.sharing.group.application.port.in.dto.response.ShareGroupSummaryRes;
import com.moneyminder.domain.sharing.group.application.port.in.dto.response.ShareInviteRes;

public interface ShareInviteUseCase {

    ShareInviteRes create(ShareInviteServiceCreateReq request);

    void revoke(ShareInviteServiceRevokeReq request);

    ShareGroupSummaryRes accept(ShareInviteServiceTokenReq request);
}

package com.moneyminder.domain.sharing.group.application.port.in;

import com.moneyminder.domain.sharing.group.application.port.in.dto.request.ShareInviteServiceTokenReq;
import com.moneyminder.domain.sharing.group.application.port.in.dto.response.ShareInvitePreviewRes;

public interface ShareInviteQuery {

    ShareInvitePreviewRes getPreview(ShareInviteServiceTokenReq request);
}

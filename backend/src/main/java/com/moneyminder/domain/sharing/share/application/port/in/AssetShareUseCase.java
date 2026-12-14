package com.moneyminder.domain.sharing.share.application.port.in;

import com.moneyminder.domain.sharing.share.application.port.in.dto.request.AssetShareServiceDeletedReq;
import com.moneyminder.domain.sharing.share.application.port.in.dto.request.AssetShareServiceGroupReq;
import com.moneyminder.domain.sharing.share.application.port.in.dto.request.ShareServiceMemberLeftReq;
import com.moneyminder.domain.sharing.share.application.port.in.dto.request.ShareServiceWithdrawReq;
import com.moneyminder.domain.sharing.share.application.port.in.dto.response.AssetShareStateRes;

public interface AssetShareUseCase {

    AssetShareStateRes share(AssetShareServiceGroupReq request);

    void unshare(AssetShareServiceGroupReq request);

    void deleteOf(AssetShareServiceDeletedReq request);

    void removeMember(ShareServiceMemberLeftReq request);

    void withdraw(ShareServiceWithdrawReq request);
}

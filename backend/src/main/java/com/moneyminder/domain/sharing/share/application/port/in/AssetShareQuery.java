package com.moneyminder.domain.sharing.share.application.port.in;

import com.moneyminder.domain.sharing.share.application.port.in.dto.request.AssetShareServiceAssetReq;
import com.moneyminder.domain.sharing.share.application.port.in.dto.request.AssetShareServiceGroupAssetsReq;
import com.moneyminder.domain.sharing.share.application.port.in.dto.request.ShareServiceMemberReq;
import com.moneyminder.domain.sharing.share.application.port.in.dto.response.AssetShareStateRes;
import com.moneyminder.domain.sharing.share.application.port.in.dto.response.MyAssetShareRes;
import com.moneyminder.domain.sharing.share.application.port.in.dto.response.SharedAssetRes;
import java.util.List;

public interface AssetShareQuery {

    List<AssetShareStateRes> getShares(AssetShareServiceAssetReq request);

    List<MyAssetShareRes> getMyShares(Long userId);

    List<SharedAssetRes> getGroupAssets(AssetShareServiceGroupAssetsReq request);

    int countMemberAssets(ShareServiceMemberReq request);
}

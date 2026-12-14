package com.moneyminder.domain.ledger.asset.application.port.in;

import com.moneyminder.domain.ledger.asset.application.port.in.dto.request.AssetServiceOwnerReq;
import com.moneyminder.domain.ledger.asset.application.port.in.dto.response.AssetRes;
import com.moneyminder.domain.ledger.asset.application.port.in.dto.response.AssetShareRes;
import com.moneyminder.domain.ledger.asset.application.port.in.dto.response.MyAssetsRes;
import java.util.Collection;
import java.util.List;

public interface AssetQuery {

    MyAssetsRes getMine(Long userId);

    AssetRes getById(AssetServiceOwnerReq request);

    List<AssetShareRes> findByIds(Collection<Long> assetIds);
}

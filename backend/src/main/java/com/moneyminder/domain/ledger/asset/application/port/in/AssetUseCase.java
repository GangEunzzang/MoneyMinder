package com.moneyminder.domain.ledger.asset.application.port.in;

import com.moneyminder.domain.ledger.asset.application.port.in.dto.request.AssetServiceCreateReq;
import com.moneyminder.domain.ledger.asset.application.port.in.dto.request.AssetServiceOwnerReq;
import com.moneyminder.domain.ledger.asset.application.port.in.dto.request.AssetServiceUpdateReq;
import com.moneyminder.domain.ledger.asset.application.port.in.dto.request.AssetServiceWithdrawReq;
import com.moneyminder.domain.ledger.asset.application.port.in.dto.response.AssetRes;

public interface AssetUseCase {

    AssetRes create(AssetServiceCreateReq request);

    AssetRes update(AssetServiceUpdateReq request);

    void delete(AssetServiceOwnerReq request);

    void deleteAllByUser(AssetServiceWithdrawReq request);
}

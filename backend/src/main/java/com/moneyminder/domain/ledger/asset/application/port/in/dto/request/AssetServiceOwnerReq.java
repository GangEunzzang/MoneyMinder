package com.moneyminder.domain.ledger.asset.application.port.in.dto.request;

import lombok.Builder;

@Builder
public record AssetServiceOwnerReq(
        Long assetId,
        Long userId
) {

}

package com.moneyminder.domain.ledger.asset.application.port.in.dto.request;

import com.moneyminder.domain.ledger.asset.domain.AssetChange;
import com.moneyminder.domain.ledger.asset.domain.type.AssetKind;
import java.math.BigInteger;
import java.time.LocalDate;
import lombok.Builder;

@Builder
public record AssetServiceUpdateReq(
        Long assetId,
        Long userId,
        String name,
        BigInteger amount,
        LocalDate asOf,
        AssetKind kind
) {

    public AssetChange toChange() {
        return AssetChange.builder()
                .name(name)
                .amount(amount)
                .asOf(asOf)
                .kind(kind)
                .build();
    }
}

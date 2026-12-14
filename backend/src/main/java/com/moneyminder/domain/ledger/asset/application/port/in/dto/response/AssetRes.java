package com.moneyminder.domain.ledger.asset.application.port.in.dto.response;

import com.moneyminder.domain.ledger.asset.domain.Asset;
import com.moneyminder.domain.ledger.asset.domain.type.AssetKind;
import java.math.BigInteger;
import java.time.LocalDate;
import lombok.Builder;

@Builder
public record AssetRes(
        Long assetId,
        String name,
        BigInteger amount,
        LocalDate asOf,
        AssetKind kind
) {

    public static AssetRes from(Asset asset) {
        return AssetRes.builder()
                .assetId(asset.getId())
                .name(asset.getName())
                .amount(asset.getAmount())
                .asOf(asset.getAsOf())
                .kind(asset.getKind())
                .build();
    }
}

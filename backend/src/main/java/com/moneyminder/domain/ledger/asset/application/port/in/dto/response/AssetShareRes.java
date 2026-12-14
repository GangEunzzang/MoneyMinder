package com.moneyminder.domain.ledger.asset.application.port.in.dto.response;

import com.moneyminder.domain.ledger.asset.domain.Asset;
import java.math.BigInteger;
import java.time.LocalDate;
import lombok.Builder;

@Builder
public record AssetShareRes(
        Long assetId,
        Long userId,
        String name,
        BigInteger amount,
        LocalDate asOf,
        String kind
) {

    public static AssetShareRes from(Asset asset) {
        return AssetShareRes.builder()
                .assetId(asset.getId())
                .userId(asset.getUserId())
                .name(asset.getName())
                .amount(asset.getAmount())
                .asOf(asset.getAsOf())
                .kind(asset.getKind().name())
                .build();
    }
}

package com.moneyminder.domain.sharing.share.application.port.in.dto.response;

import com.moneyminder.domain.sharing.share.application.port.out.SharedAssetView;
import java.math.BigInteger;
import java.time.LocalDate;
import lombok.Builder;

@Builder
public record SharedAssetRes(
        Long assetId,
        Long ownerUserId,
        String name,
        BigInteger amount,
        LocalDate asOf,
        String kind
) {

    public static SharedAssetRes from(SharedAssetView asset) {
        return SharedAssetRes.builder()
                .assetId(asset.assetId())
                .ownerUserId(asset.userId())
                .name(asset.name())
                .amount(asset.amount())
                .asOf(asset.asOf())
                .kind(asset.kind())
                .build();
    }
}

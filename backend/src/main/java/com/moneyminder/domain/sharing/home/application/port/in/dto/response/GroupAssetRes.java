package com.moneyminder.domain.sharing.home.application.port.in.dto.response;

import com.moneyminder.domain.sharing.home.application.port.out.HomeAsset;
import com.moneyminder.domain.sharing.home.application.port.out.HomeGroup;
import java.math.BigInteger;
import java.time.LocalDate;
import lombok.Builder;

@Builder
public record GroupAssetRes(
        Long assetId,
        String name,
        BigInteger amount,
        LocalDate asOf,
        String kind,
        Long ownerUserId,
        String ownerName
) {

    public static GroupAssetRes of(HomeAsset asset, HomeGroup group) {
        return GroupAssetRes.builder()
                .assetId(asset.assetId())
                .name(asset.name())
                .amount(asset.amount())
                .asOf(asset.asOf())
                .kind(asset.kind())
                .ownerUserId(asset.ownerUserId())
                .ownerName(group.nicknameOf(asset.ownerUserId()))
                .build();
    }
}

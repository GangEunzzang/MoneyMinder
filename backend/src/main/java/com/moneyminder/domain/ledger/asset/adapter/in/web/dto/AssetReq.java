package com.moneyminder.domain.ledger.asset.adapter.in.web.dto;

import com.moneyminder.domain.ledger.asset.application.port.in.dto.request.AssetServiceCreateReq;
import com.moneyminder.domain.ledger.asset.application.port.in.dto.request.AssetServiceUpdateReq;
import com.moneyminder.domain.ledger.asset.domain.Asset;
import com.moneyminder.domain.ledger.asset.domain.type.AssetKind;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.PositiveOrZero;
import jakarta.validation.constraints.Size;
import java.math.BigInteger;
import java.time.LocalDate;

public record AssetReq(

        @NotBlank
        @Size(max = Asset.MAX_NAME_LENGTH)
        String name,

        @NotNull
        @PositiveOrZero
        BigInteger amount,

        @NotNull
        LocalDate asOf,

        @NotNull
        AssetKind kind,

        @Size(max = 100)
        String clientKey
) {

    public AssetServiceCreateReq toCreate(Long userId) {
        return AssetServiceCreateReq.builder()
                .userId(userId)
                .name(name)
                .amount(amount)
                .asOf(asOf)
                .kind(kind)
                .clientKey(clientKey)
                .build();
    }

    public AssetServiceUpdateReq toUpdate(Long assetId, Long userId) {
        return AssetServiceUpdateReq.builder()
                .assetId(assetId)
                .userId(userId)
                .name(name)
                .amount(amount)
                .asOf(asOf)
                .kind(kind)
                .build();
    }
}

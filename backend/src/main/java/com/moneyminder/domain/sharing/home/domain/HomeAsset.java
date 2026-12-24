package com.moneyminder.domain.sharing.home.domain;

import java.math.BigInteger;
import java.time.LocalDate;
import lombok.Builder;

@Builder
public record HomeAsset(
        Long assetId,
        Long ownerUserId,
        String name,
        BigInteger amount,
        LocalDate asOf,
        String kind
) {

}

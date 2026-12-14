package com.moneyminder.domain.sharing.share.application.port.out;

import java.math.BigInteger;
import java.time.LocalDate;
import lombok.Builder;

@Builder
public record SharedAssetView(
        Long assetId,
        Long userId,
        String name,
        BigInteger amount,
        LocalDate asOf,
        String kind
) {

}

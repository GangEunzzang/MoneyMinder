package com.moneyminder.domain.ledger.asset.domain;

import com.moneyminder.domain.ledger.asset.domain.type.AssetKind;
import java.math.BigInteger;
import java.time.LocalDate;
import lombok.Builder;

@Builder
public record AssetChange(
        String name,
        BigInteger amount,
        LocalDate asOf,
        AssetKind kind
) {

}

package com.moneyminder.domain.ledger.asset.application.port.in.dto.response;

import com.moneyminder.domain.ledger.asset.domain.Asset;
import java.math.BigInteger;
import java.util.List;

public record MyAssetsRes(
        BigInteger total,
        List<AssetRes> assets
) {

    public static MyAssetsRes from(List<Asset> assets) {
        return new MyAssetsRes(
                assets.stream().map(Asset::getAmount).reduce(BigInteger.ZERO, BigInteger::add),
                assets.stream().map(AssetRes::from).toList());
    }
}

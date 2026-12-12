package com.moneyminder.domain.sharing.share.application.port.in.dto.response;

import com.moneyminder.domain.sharing.share.domain.ShareableRecord;
import java.math.BigInteger;
import java.util.List;

public record AutoSharePreviewRes(
        int count,
        BigInteger totalAmount
) {

    public static AutoSharePreviewRes of(List<ShareableRecord> records) {
        BigInteger total = records.stream()
                .map(ShareableRecord::amount)
                .reduce(BigInteger.ZERO, BigInteger::add);

        return new AutoSharePreviewRes(records.size(), total);
    }
}

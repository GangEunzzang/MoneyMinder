package com.moneyminder.domain.sharing.share.application.port.out;

import java.math.BigInteger;
import java.time.LocalDate;
import lombok.Builder;

@Builder
public record SharedRecordView(
        Long accountId,
        BigInteger amount,
        LocalDate transactionDate,
        String merchant,
        String categoryCode,
        String categoryName,
        String categoryType
) {

}

package com.moneyminder.domain.sharing.home.application.port.in.dto.response;

import com.moneyminder.domain.sharing.home.application.port.out.HomeRecord;
import java.math.BigInteger;
import java.time.LocalDate;
import lombok.Builder;

@Builder
public record GroupRecordRes(
        Long accountId,
        BigInteger amount,
        LocalDate transactionDate,
        String categoryCode,
        String categoryName,
        String categoryType,
        String merchant,
        Long sharerUserId,
        String sharerName
) {

    public static GroupRecordRes from(HomeRecord record) {
        return GroupRecordRes.builder()
                .accountId(record.accountId())
                .amount(record.amount())
                .transactionDate(record.transactionDate())
                .categoryCode(record.categoryCode())
                .categoryName(record.categoryName())
                .categoryType(record.categoryType())
                .merchant(record.merchant())
                .sharerUserId(record.sharerUserId())
                .sharerName(record.sharerName())
                .build();
    }
}

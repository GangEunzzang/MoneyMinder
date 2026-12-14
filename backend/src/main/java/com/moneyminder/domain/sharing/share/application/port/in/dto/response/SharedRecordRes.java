package com.moneyminder.domain.sharing.share.application.port.in.dto.response;

import com.moneyminder.domain.sharing.share.application.port.out.SharedRecordView;
import com.moneyminder.domain.sharing.share.application.port.out.SharingGroup;
import com.moneyminder.domain.sharing.share.domain.RecordShare;
import java.math.BigInteger;
import java.time.LocalDate;
import lombok.Builder;

@Builder
public record SharedRecordRes(
        Long accountId,
        BigInteger amount,
        LocalDate transactionDate,
        String categoryCode,
        String categoryName,
        String categoryType,
        boolean defaultCategory,
        String merchant,
        Long sharerUserId,
        String sharerName
) {

    public static SharedRecordRes of(RecordShare share, SharedRecordView record, SharingGroup group) {
        return SharedRecordRes.builder()
                .accountId(record.accountId())
                .amount(record.amount())
                .transactionDate(record.transactionDate())
                .categoryCode(record.categoryCode())
                .categoryName(record.categoryName())
                .categoryType(record.categoryType())
                .defaultCategory(record.defaultCategory())
                .merchant(record.merchant())
                .sharerUserId(share.getUserId())
                .sharerName(group.nameOf(share.getUserId()))
                .build();
    }
}

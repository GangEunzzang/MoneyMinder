package com.moneyminder.domain.sharing.budget.adapter.out.share;

import com.moneyminder.domain.sharing.budget.application.port.out.SharedRecordReader;
import com.moneyminder.domain.sharing.budget.domain.SharedRecord;
import com.moneyminder.domain.sharing.share.application.port.in.RecordShareQuery;
import com.moneyminder.domain.sharing.share.application.port.in.dto.request.RecordShareServiceGroupMonthReq;
import com.moneyminder.domain.sharing.share.application.port.in.dto.response.SharedRecordRes;
import java.time.YearMonth;
import java.util.List;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Component;

@RequiredArgsConstructor
@Component
public class SharedRecordReaderAdapter implements SharedRecordReader {

    private final RecordShareQuery recordShareQuery;

    @Override
    public List<SharedRecord> getMonthRecords(Long groupId, Long userId, YearMonth month) {
        return recordShareQuery.getGroupRecords(RecordShareServiceGroupMonthReq.builder()
                        .groupId(groupId)
                        .userId(userId)
                        .month(month)
                        .build()).stream()
                .map(SharedRecordReaderAdapter::toSharedRecord)
                .toList();
    }

    private static SharedRecord toSharedRecord(SharedRecordRes record) {
        return SharedRecord.builder()
                .accountId(record.accountId())
                .amount(record.amount())
                .transactionDate(record.transactionDate())
                .categoryCode(record.categoryCode())
                .categoryName(record.categoryName())
                .categoryType(record.categoryType())
                .defaultCategory(record.defaultCategory())
                .merchant(record.merchant())
                .sharerUserId(record.sharerUserId())
                .sharerName(record.sharerName())
                .build();
    }
}

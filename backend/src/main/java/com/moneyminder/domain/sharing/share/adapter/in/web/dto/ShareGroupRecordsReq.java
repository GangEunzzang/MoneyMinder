package com.moneyminder.domain.sharing.share.adapter.in.web.dto;

import com.moneyminder.domain.sharing.share.application.port.in.dto.request.RecordShareServiceGroupMonthReq;
import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotNull;
import java.time.YearMonth;

public record ShareGroupRecordsReq(

        @NotNull
        @Min(2000)
        @Max(2100)
        Integer year,

        @NotNull
        @Min(1)
        @Max(12)
        Integer month
) {

    public RecordShareServiceGroupMonthReq toService(Long groupId, Long userId) {
        return RecordShareServiceGroupMonthReq.builder()
                .groupId(groupId)
                .userId(userId)
                .month(YearMonth.of(year, month))
                .build();
    }
}

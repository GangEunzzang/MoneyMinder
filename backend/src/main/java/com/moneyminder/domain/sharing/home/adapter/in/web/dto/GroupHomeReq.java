package com.moneyminder.domain.sharing.home.adapter.in.web.dto;

import com.moneyminder.domain.sharing.home.application.port.in.dto.request.GroupHomeServiceMonthReq;
import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotNull;
import java.time.YearMonth;

public record GroupHomeReq(

        @NotNull
        @Min(2000)
        @Max(2100)
        Integer year,

        @NotNull
        @Min(1)
        @Max(12)
        Integer month
) {

    public GroupHomeServiceMonthReq toService(Long groupId, Long userId) {
        return GroupHomeServiceMonthReq.builder()
                .groupId(groupId)
                .userId(userId)
                .month(YearMonth.of(year, month))
                .build();
    }
}

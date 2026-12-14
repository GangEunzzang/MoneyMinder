package com.moneyminder.domain.sharing.home.application.port.in.dto.request;

import java.time.YearMonth;
import lombok.Builder;

@Builder
public record GroupHomeServiceMonthReq(
        Long groupId,
        Long userId,
        YearMonth month
) {

}

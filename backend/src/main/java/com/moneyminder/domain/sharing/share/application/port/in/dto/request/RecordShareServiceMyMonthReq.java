package com.moneyminder.domain.sharing.share.application.port.in.dto.request;

import java.time.YearMonth;
import lombok.Builder;

@Builder
public record RecordShareServiceMyMonthReq(
        Long userId,
        YearMonth month
) {

}

package com.moneyminder.domain.sharing.share.application.port.in.dto.request;

import java.time.LocalDate;
import lombok.Builder;

@Builder
public record RecordShareServiceDateReq(
        Long accountId,
        LocalDate transactionDate
) {

}

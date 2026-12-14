package com.moneyminder.domain.ledger.accountbook.application.port.in.dto.request;

import lombok.Builder;

@Builder
public record AccountBookServiceWithdrawReq(
        Long userId
) {

}

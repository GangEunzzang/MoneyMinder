package com.moneyminder.domain.ledger.category.application.port.in.dto.request;

import lombok.Builder;

@Builder
public record CategoryServiceWithdrawReq(
        Long userId
) {

}

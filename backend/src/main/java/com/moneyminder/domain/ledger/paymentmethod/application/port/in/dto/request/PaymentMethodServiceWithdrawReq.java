package com.moneyminder.domain.ledger.paymentmethod.application.port.in.dto.request;

import lombok.Builder;

@Builder
public record PaymentMethodServiceWithdrawReq(
        Long userId
) {

}

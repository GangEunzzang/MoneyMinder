package com.moneyminder.domain.ledger.paymentmethod.application.port.in.dto.request;

import com.moneyminder.domain.ledger.paymentmethod.domain.PaymentMethodChange;
import com.moneyminder.domain.ledger.paymentmethod.domain.type.PaymentKind;
import lombok.Builder;

@Builder
public record PaymentMethodServiceUpdateReq(
        Long paymentMethodId,
        Long userId,
        String name,
        PaymentKind kind,
        String color,
        Integer billingDay,
        String captureAlias
) {

    public PaymentMethodChange toChange() {
        return PaymentMethodChange.builder()
                .name(name)
                .kind(kind)
                .color(color)
                .billingDay(billingDay)
                .build();
    }

}

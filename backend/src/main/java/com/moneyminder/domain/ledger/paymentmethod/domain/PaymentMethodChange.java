package com.moneyminder.domain.ledger.paymentmethod.domain;

import com.moneyminder.domain.ledger.paymentmethod.domain.type.PaymentKind;
import lombok.Builder;

@Builder
public record PaymentMethodChange(
        String name,
        PaymentKind kind,
        String color,
        Integer billingDay
) {

}

package com.moneyminder.domain.ledger.paymentmethod.domain.event;

import com.moneyminder.domain.ledger.paymentmethod.domain.PaymentMethod;

public record PaymentMethodDeleted(
        Long paymentMethodId,
        Long userId
) {

    public static PaymentMethodDeleted from(PaymentMethod paymentMethod) {
        return new PaymentMethodDeleted(paymentMethod.getId(), paymentMethod.getUserId());
    }
}

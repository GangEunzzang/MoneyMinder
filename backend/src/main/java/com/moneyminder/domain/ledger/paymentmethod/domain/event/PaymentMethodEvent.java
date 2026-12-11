package com.moneyminder.domain.ledger.paymentmethod.domain.event;

import com.moneyminder.domain.ledger.paymentmethod.domain.PaymentMethod;

public sealed interface PaymentMethodEvent {

    Long paymentMethodId();

    record Deleted(
            Long paymentMethodId,
            Long userId
    ) implements PaymentMethodEvent {

        public static Deleted from(PaymentMethod paymentMethod) {
            return new Deleted(paymentMethod.getId(), paymentMethod.getUserId());
        }
    }
}

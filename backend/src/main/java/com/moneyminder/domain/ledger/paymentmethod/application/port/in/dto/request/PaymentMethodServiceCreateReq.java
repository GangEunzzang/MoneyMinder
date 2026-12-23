package com.moneyminder.domain.ledger.paymentmethod.application.port.in.dto.request;

import com.moneyminder.domain.ledger.paymentmethod.domain.PaymentMethod;
import com.moneyminder.domain.ledger.paymentmethod.domain.type.PaymentKind;
import lombok.Builder;

@Builder
public record PaymentMethodServiceCreateReq(
        Long userId,
        String name,
        PaymentKind kind,
        String color,
        Integer billingDay,
        String captureAlias,
        String clientKey
) {

    public PaymentMethod toDomain(int sortOrder) {
        return PaymentMethod.create(userId, name, kind, color, billingDay, sortOrder, captureAlias,
                clientKey);
    }
}

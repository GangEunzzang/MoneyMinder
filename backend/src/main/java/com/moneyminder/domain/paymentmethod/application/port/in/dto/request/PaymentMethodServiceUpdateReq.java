package com.moneyminder.domain.paymentmethod.application.port.in.dto.request;

import com.moneyminder.domain.paymentmethod.domain.type.PaymentKind;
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
}

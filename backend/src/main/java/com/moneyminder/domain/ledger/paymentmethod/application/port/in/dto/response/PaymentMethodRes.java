package com.moneyminder.domain.ledger.paymentmethod.application.port.in.dto.response;

import com.moneyminder.domain.ledger.paymentmethod.domain.PaymentMethod;
import com.moneyminder.domain.ledger.paymentmethod.domain.type.PaymentKind;
import lombok.Builder;

@Builder
public record PaymentMethodRes(
        Long paymentMethodId,
        String name,
        PaymentKind kind,
        String color,
        Integer billingDay,
        int sortOrder,
        String captureAlias,
        String clientKey
) {

    public static PaymentMethodRes from(PaymentMethod paymentMethod) {
        return PaymentMethodRes.builder()
                .paymentMethodId(paymentMethod.getId())
                .name(paymentMethod.getName())
                .kind(paymentMethod.getKind())
                .color(paymentMethod.getColor())
                .billingDay(paymentMethod.getBillingDay())
                .sortOrder(paymentMethod.getSortOrder())
                .captureAlias(paymentMethod.getCaptureAlias())
                .clientKey(paymentMethod.getClientKey())
                .build();
    }
}

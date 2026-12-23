package com.moneyminder.domain.ledger.paymentmethod.application.port.in.dto.request;

import com.moneyminder.domain.ledger.paymentmethod.domain.PaymentMethod;
import com.moneyminder.domain.ledger.paymentmethod.domain.type.PaymentKind;
import lombok.Builder;

/** 값이 없는 칸은 그대로 둔다. 결제일은 0, 결제 알림 이름은 빈 문자열이 와야 끊는다. */
@Builder
public record PaymentMethodServicePatchReq(
        Long paymentMethodId,
        Long userId,
        String name,
        PaymentKind kind,
        String color,
        Integer billingDay,
        String captureAlias
) {

    public PaymentMethodServiceUpdateReq fillFrom(PaymentMethod paymentMethod) {
        PaymentKind kindAfter = kind == null ? paymentMethod.getKind() : kind;

        return PaymentMethodServiceUpdateReq.builder()
                .paymentMethodId(paymentMethodId)
                .userId(userId)
                .name(name == null ? paymentMethod.getName() : name)
                .kind(kindAfter)
                .color(color == null ? paymentMethod.getColor() : color)
                .billingDay(billingDayAfter(paymentMethod, kindAfter))
                .captureAlias(captureAlias)
                .build();
    }

    private Integer billingDayAfter(PaymentMethod paymentMethod, PaymentKind kindAfter) {
        if (billingDay != null) {
            return billingDay == 0 ? null : billingDay;
        }

        return PaymentKind.CARD.equals(kindAfter) ? paymentMethod.getBillingDay() : null;
    }
}

package com.moneyminder.domain.ledger.paymentmethod.adapter.in.web.dto;

import com.moneyminder.domain.ledger.paymentmethod.application.port.in.dto.request.PaymentMethodServiceUpdateReq;
import com.moneyminder.domain.ledger.paymentmethod.domain.type.PaymentKind;
import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;
import lombok.Builder;

@Builder
public record PaymentMethodUpdateReq(

        @NotBlank
        String name,

        @NotNull
        PaymentKind kind,

        String color,

        @Min(1)
        @Max(31)
        Integer billingDay,

        @Size(max = 50)
        String captureAlias
) {

    public PaymentMethodServiceUpdateReq toService(Long paymentMethodId, Long userId) {
        return PaymentMethodServiceUpdateReq.builder()
                .paymentMethodId(paymentMethodId)
                .userId(userId)
                .name(name)
                .kind(kind)
                .color(color)
                .billingDay(billingDay)
                .captureAlias(captureAlias)
                .build();
    }
}

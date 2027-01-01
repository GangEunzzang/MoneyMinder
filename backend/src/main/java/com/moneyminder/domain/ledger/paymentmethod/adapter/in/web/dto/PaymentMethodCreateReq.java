package com.moneyminder.domain.ledger.paymentmethod.adapter.in.web.dto;

import com.moneyminder.domain.ledger.paymentmethod.application.port.in.dto.request.PaymentMethodServiceCreateReq;
import com.moneyminder.domain.ledger.paymentmethod.domain.type.PaymentKind;
import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;
import lombok.Builder;

@Builder
public record PaymentMethodCreateReq(

        @NotBlank
        String name,

        @NotNull
        PaymentKind kind,

        String color,

        @Min(1)
        @Max(31)
        Integer billingDay,

        @Size(max = 50)
        String captureAlias,

        @Size(max = 100)
        String clientKey
) {

    public PaymentMethodServiceCreateReq toService(Long userId) {
        return PaymentMethodServiceCreateReq.builder()
                .userId(userId)
                .name(name)
                .kind(kind)
                .color(color)
                .billingDay(billingDay)
                .captureAlias(captureAlias)
                .clientKey(clientKey)
                .build();
    }
}

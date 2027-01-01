package com.moneyminder.domain.ledger.paymentmethod.adapter.in.web.dto;

import com.moneyminder.domain.ledger.paymentmethod.application.port.in.dto.request.PaymentMethodServicePatchReq;
import com.moneyminder.domain.ledger.paymentmethod.domain.type.PaymentKind;
import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;
import lombok.Builder;

@Builder
public record PaymentMethodPatchReq(

        @Pattern(regexp = "(?s).*\\S.*")
        String name,

        PaymentKind kind,

        String color,

        @Min(0)
        @Max(31)
        Integer billingDay,

        @Size(max = 50)
        String captureAlias
) {

    public PaymentMethodServicePatchReq toService(Long paymentMethodId, Long userId) {
        return PaymentMethodServicePatchReq.builder()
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

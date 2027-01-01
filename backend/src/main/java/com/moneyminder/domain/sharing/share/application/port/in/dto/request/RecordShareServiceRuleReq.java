package com.moneyminder.domain.sharing.share.application.port.in.dto.request;

import lombok.Builder;

@Builder
public record RecordShareServiceRuleReq(
        Long accountId,
        Long paymentMethodId
) {

    public boolean hasPaymentMethod() {
        return paymentMethodId != null;
    }
}

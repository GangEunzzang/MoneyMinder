package com.moneyminder.domain.sharing.share.application.port.in.dto.request;

import com.moneyminder.domain.sharing.share.domain.AutoShareRule;
import lombok.Builder;

@Builder
public record AutoShareRuleServicePreviewReq(
        Long paymentMethodId,
        Long userId,
        Long groupId
) {

    public AutoShareRule toDomain() {
        return AutoShareRule.turnOn(paymentMethodId, userId, groupId);
    }
}

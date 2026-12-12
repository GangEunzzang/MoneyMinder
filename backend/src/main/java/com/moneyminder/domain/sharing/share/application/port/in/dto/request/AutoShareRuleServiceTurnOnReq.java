package com.moneyminder.domain.sharing.share.application.port.in.dto.request;

import com.moneyminder.domain.sharing.share.domain.AutoShareRule;
import lombok.Builder;

@Builder
public record AutoShareRuleServiceTurnOnReq(
        Long paymentMethodId,
        Long userId,
        Long groupId,
        boolean includeThisMonth
) {

    public AutoShareRule toDomain() {
        return AutoShareRule.turnOn(paymentMethodId, userId, groupId);
    }
}

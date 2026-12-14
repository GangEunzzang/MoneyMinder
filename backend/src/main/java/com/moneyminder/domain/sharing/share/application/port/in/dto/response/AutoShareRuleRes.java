package com.moneyminder.domain.sharing.share.application.port.in.dto.response;

import com.moneyminder.domain.sharing.share.domain.AutoShareRule;
import lombok.Builder;

@Builder
public record AutoShareRuleRes(
        Long paymentMethodId,
        Long groupId,
        int sharedThisMonth
) {

    public static AutoShareRuleRes of(AutoShareRule rule, int sharedThisMonth) {
        return AutoShareRuleRes.builder()
                .paymentMethodId(rule.getPaymentMethodId())
                .groupId(rule.getGroupId())
                .sharedThisMonth(sharedThisMonth)
                .build();
    }
}

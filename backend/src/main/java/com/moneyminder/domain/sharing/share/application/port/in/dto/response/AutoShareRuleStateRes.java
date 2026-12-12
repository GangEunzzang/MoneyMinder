package com.moneyminder.domain.sharing.share.application.port.in.dto.response;

import com.moneyminder.domain.sharing.share.application.port.out.SharingGroup;
import com.moneyminder.domain.sharing.share.domain.AutoShareRule;
import java.util.Optional;
import lombok.Builder;

@Builder
public record AutoShareRuleStateRes(
        Long paymentMethodId,
        boolean enabled,
        Long groupId,
        String groupName
) {

    public static AutoShareRuleStateRes off(Long paymentMethodId) {
        return AutoShareRuleStateRes.builder()
                .paymentMethodId(paymentMethodId)
                .enabled(false)
                .build();
    }

    public static AutoShareRuleStateRes of(AutoShareRule rule, Optional<SharingGroup> group) {
        return AutoShareRuleStateRes.builder()
                .paymentMethodId(rule.getPaymentMethodId())
                .enabled(true)
                .groupId(rule.getGroupId())
                .groupName(group.map(SharingGroup::name).orElse(null))
                .build();
    }
}

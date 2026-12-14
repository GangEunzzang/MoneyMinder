package com.moneyminder.domain.sharing.share.adapter.in.web.dto;

import com.moneyminder.domain.sharing.share.application.port.in.dto.request.AutoShareRuleServiceTurnOnReq;
import jakarta.validation.constraints.NotNull;

public record AutoShareRuleReq(

        @NotNull
        Long groupId,

        boolean includeThisMonth
) {

    public AutoShareRuleServiceTurnOnReq toService(Long paymentMethodId, Long userId) {
        return AutoShareRuleServiceTurnOnReq.builder()
                .paymentMethodId(paymentMethodId)
                .userId(userId)
                .groupId(groupId)
                .includeThisMonth(includeThisMonth)
                .build();
    }
}

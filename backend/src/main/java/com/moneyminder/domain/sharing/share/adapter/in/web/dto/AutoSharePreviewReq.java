package com.moneyminder.domain.sharing.share.adapter.in.web.dto;

import com.moneyminder.domain.sharing.share.application.port.in.dto.request.AutoShareRuleServicePreviewReq;
import jakarta.validation.constraints.NotNull;

public record AutoSharePreviewReq(

        @NotNull
        Long groupId
) {

    public AutoShareRuleServicePreviewReq toService(Long paymentMethodId, Long userId) {
        return AutoShareRuleServicePreviewReq.builder()
                .paymentMethodId(paymentMethodId)
                .userId(userId)
                .groupId(groupId)
                .build();
    }
}

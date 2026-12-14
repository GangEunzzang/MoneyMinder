package com.moneyminder.domain.sharing.share.application.port.in.dto.response;

import com.moneyminder.domain.sharing.share.application.port.out.ShareCard;
import lombok.Builder;

@Builder
public record AutoShareCardRes(
        Long paymentMethodId,
        String name,
        String kind,
        String color
) {

    public static AutoShareCardRes from(ShareCard card) {
        return AutoShareCardRes.builder()
                .paymentMethodId(card.paymentMethodId())
                .name(card.name())
                .kind(card.kind())
                .color(card.color())
                .build();
    }
}

package com.moneyminder.domain.sharing.home.application.port.in.dto.response;

import com.moneyminder.domain.sharing.home.application.port.out.HomeCard;

public record GroupCardRes(
        Long paymentMethodId,
        String name,
        String kind,
        String color
) {

    public static GroupCardRes from(HomeCard card) {
        return new GroupCardRes(card.paymentMethodId(), card.name(), card.kind(), card.color());
    }
}

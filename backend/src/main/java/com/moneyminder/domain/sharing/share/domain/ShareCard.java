package com.moneyminder.domain.sharing.share.domain;

import lombok.Builder;

@Builder
public record ShareCard(
        Long paymentMethodId,
        String name,
        String kind,
        String color,
        int sortOrder
) {

}

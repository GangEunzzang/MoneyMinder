package com.moneyminder.domain.sharing.home.domain;

public record HomeCard(
        Long paymentMethodId,
        String name,
        String kind,
        String color
) {

}

package com.moneyminder.domain.sharing.home.application.port.out;

public record HomeCard(
        Long paymentMethodId,
        String name,
        String kind,
        String color
) {

}

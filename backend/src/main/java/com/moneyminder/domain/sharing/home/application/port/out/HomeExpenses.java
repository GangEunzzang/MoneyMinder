package com.moneyminder.domain.sharing.home.application.port.out;

import java.math.BigInteger;

public record HomeExpenses(
        int count,
        BigInteger total
) {

}

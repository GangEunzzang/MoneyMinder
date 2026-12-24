package com.moneyminder.domain.sharing.home.domain;

import java.math.BigInteger;

public record HomeExpenses(
        int count,
        BigInteger total
) {

}

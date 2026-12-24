package com.moneyminder.domain.sharing.home.domain;

import java.math.BigInteger;
import lombok.Builder;

@Builder
public record HomeBudget(
        BigInteger amount,
        BigInteger spent,
        BigInteger remaining,
        Integer percentUsed,
        int daysLeft
) {

}

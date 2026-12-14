package com.moneyminder.domain.sharing.budget.application.port.in.dto.response;

import java.math.BigInteger;

public record GroupBudgetRemainingRes(
        Long groupId,
        BigInteger remaining
) {

}

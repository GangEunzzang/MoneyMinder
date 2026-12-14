package com.moneyminder.domain.sharing.share.application.port.in.dto.response;

import java.math.BigInteger;

public record MemberExpenseRes(
        int count,
        BigInteger total
) {

}

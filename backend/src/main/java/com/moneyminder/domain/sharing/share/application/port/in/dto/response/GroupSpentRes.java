package com.moneyminder.domain.sharing.share.application.port.in.dto.response;

import java.math.BigInteger;

public record GroupSpentRes(
        Long groupId,
        BigInteger spent
) {

    public static GroupSpentRes of(Long groupId, BigInteger spent) {
        return new GroupSpentRes(groupId, spent);
    }
}

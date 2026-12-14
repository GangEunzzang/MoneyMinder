package com.moneyminder.domain.sharing.home.application.port.in.dto.response;

import com.moneyminder.domain.sharing.home.application.port.out.MyHomeGroup;
import java.math.BigInteger;
import lombok.Builder;

@Builder
public record MyShareGroupRes(
        Long groupId,
        String name,
        int memberCount,
        String myRole,
        BigInteger remainingBudget
) {

    public static MyShareGroupRes of(MyHomeGroup group, BigInteger remainingBudget) {
        return MyShareGroupRes.builder()
                .groupId(group.groupId())
                .name(group.name())
                .memberCount(group.memberCount())
                .myRole(group.myRole())
                .remainingBudget(remainingBudget)
                .build();
    }
}

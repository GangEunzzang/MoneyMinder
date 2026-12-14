package com.moneyminder.domain.sharing.home.application.port.in.dto.response;

import com.moneyminder.domain.sharing.home.application.port.out.HomeExpenses;
import com.moneyminder.domain.sharing.home.application.port.out.HomeGroup;
import java.math.BigInteger;
import lombok.Builder;

@Builder
public record LeavePreviewRes(
        int sharedExpenseCount,
        BigInteger sharedExpenseTotal,
        int sharedAssetCount,
        int autoShareCardCount,
        String nextAdminName,
        boolean groupWillBeDeleted
) {

    public static LeavePreviewRes of(HomeGroup group, Long targetUserId, HomeExpenses expenses, int sharedAssetCount,
            int autoShareCardCount) {
        return LeavePreviewRes.builder()
                .sharedExpenseCount(expenses.count())
                .sharedExpenseTotal(expenses.total())
                .sharedAssetCount(sharedAssetCount)
                .autoShareCardCount(autoShareCardCount)
                .nextAdminName(group.nextAdminAfter(targetUserId).map(HomeGroup.Member::nickname).orElse(null))
                .groupWillBeDeleted(group.members().size() == 1)
                .build();
    }
}

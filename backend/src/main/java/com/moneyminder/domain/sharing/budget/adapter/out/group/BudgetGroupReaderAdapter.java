package com.moneyminder.domain.sharing.budget.adapter.out.group;

import com.moneyminder.domain.sharing.budget.application.port.out.BudgetGroup;
import com.moneyminder.domain.sharing.budget.application.port.out.BudgetGroupReader;
import com.moneyminder.domain.sharing.group.application.port.in.ShareGroupQuery;
import com.moneyminder.domain.sharing.group.application.port.in.dto.request.ShareGroupServiceReadReq;
import com.moneyminder.domain.sharing.group.application.port.in.dto.response.ShareGroupSummaryRes;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Component;

@RequiredArgsConstructor
@Component
public class BudgetGroupReaderAdapter implements BudgetGroupReader {

    private final ShareGroupQuery shareGroupQuery;

    @Override
    public BudgetGroup getAsMember(Long groupId, Long userId) {
        ShareGroupSummaryRes summary = shareGroupQuery.getSummary(readRequest(groupId, userId));

        return new BudgetGroup(summary.groupId(), String.valueOf(summary.myRole()));
    }

    @Override
    public void requireAdmin(Long groupId, Long userId) {
        shareGroupQuery.requireAdmin(readRequest(groupId, userId));
    }

    private ShareGroupServiceReadReq readRequest(Long groupId, Long userId) {
        return ShareGroupServiceReadReq.builder()
                .groupId(groupId)
                .userId(userId)
                .build();
    }
}

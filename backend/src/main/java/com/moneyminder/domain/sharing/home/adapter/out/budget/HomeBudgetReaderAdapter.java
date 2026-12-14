package com.moneyminder.domain.sharing.home.adapter.out.budget;

import com.moneyminder.domain.sharing.budget.application.port.in.GroupBudgetQuery;
import com.moneyminder.domain.sharing.budget.application.port.in.dto.request.GroupBudgetServiceRemainingReq;
import com.moneyminder.domain.sharing.budget.application.port.in.dto.request.GroupBudgetServiceStatusReq;
import com.moneyminder.domain.sharing.budget.application.port.in.dto.response.BudgetStatusRes;
import com.moneyminder.domain.sharing.budget.application.port.in.dto.response.GroupBudgetRemainingRes;
import com.moneyminder.domain.sharing.home.application.port.out.HomeBudget;
import com.moneyminder.domain.sharing.home.application.port.out.HomeBudgetReader;
import java.math.BigInteger;
import java.time.YearMonth;
import java.util.Map;
import java.util.stream.Collectors;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Component;

@RequiredArgsConstructor
@Component
public class HomeBudgetReaderAdapter implements HomeBudgetReader {

    private final GroupBudgetQuery groupBudgetQuery;

    @Override
    public HomeBudget getStatus(Long groupId, YearMonth month, BigInteger spent) {
        BudgetStatusRes status = groupBudgetQuery.getStatus(GroupBudgetServiceStatusReq.builder()
                .groupId(groupId)
                .month(month)
                .spent(spent)
                .build());

        return HomeBudget.builder()
                .amount(status.amount())
                .spent(status.spent())
                .remaining(status.remaining())
                .percentUsed(status.percentUsed())
                .daysLeft(status.daysLeft())
                .build();
    }

    @Override
    public Map<Long, BigInteger> findRemainings(YearMonth month, Map<Long, BigInteger> spentByGroup) {
        return groupBudgetQuery.getRemainings(GroupBudgetServiceRemainingReq.builder()
                        .month(month)
                        .spentByGroup(spentByGroup)
                        .build()).stream()
                .collect(Collectors.toMap(GroupBudgetRemainingRes::groupId, GroupBudgetRemainingRes::remaining));
    }
}

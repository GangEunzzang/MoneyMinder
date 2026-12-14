package com.moneyminder.domain.sharing.budget.application.service;

import com.moneyminder.domain.sharing.budget.application.port.in.GroupBudgetQuery;
import com.moneyminder.domain.sharing.budget.application.port.in.GroupBudgetUseCase;
import com.moneyminder.domain.sharing.budget.application.port.in.dto.request.GroupBudgetServiceClearReq;
import com.moneyminder.domain.sharing.budget.application.port.in.dto.request.GroupBudgetServiceMonthReq;
import com.moneyminder.domain.sharing.budget.application.port.in.dto.request.GroupBudgetServiceRemainingReq;
import com.moneyminder.domain.sharing.budget.application.port.in.dto.request.GroupBudgetServiceSetReq;
import com.moneyminder.domain.sharing.budget.application.port.in.dto.request.GroupBudgetServiceStatusReq;
import com.moneyminder.domain.sharing.budget.application.port.in.dto.response.BudgetStatusRes;
import com.moneyminder.domain.sharing.budget.application.port.in.dto.response.GroupBudgetRemainingRes;
import com.moneyminder.domain.sharing.budget.application.port.in.dto.response.GroupBudgetRes;
import com.moneyminder.domain.sharing.budget.application.port.in.dto.response.GroupBudgetUsageRes;
import com.moneyminder.domain.sharing.budget.application.port.out.BudgetGroup;
import com.moneyminder.domain.sharing.budget.application.port.out.BudgetGroupReader;
import com.moneyminder.domain.sharing.budget.application.port.out.GroupBudgetRepository;
import com.moneyminder.domain.sharing.budget.application.port.out.SharedRecordReader;
import com.moneyminder.domain.sharing.budget.domain.BudgetStatus;
import com.moneyminder.domain.sharing.budget.domain.GroupBudget;
import com.moneyminder.domain.sharing.budget.domain.MonthSpending;
import java.math.BigInteger;
import java.time.Clock;
import java.time.LocalDate;
import java.time.YearMonth;
import java.util.List;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@RequiredArgsConstructor
@Service
public class GroupBudgetService implements GroupBudgetUseCase, GroupBudgetQuery {

    private final GroupBudgetRepository budgetRepository;
    private final BudgetGroupReader groupReader;
    private final SharedRecordReader recordReader;
    private final Clock clock;

    @Override
    @Transactional
    public GroupBudgetRes set(GroupBudgetServiceSetReq request) {
        groupReader.requireAdmin(request.groupId(), request.adminId());

        GroupBudget budget = budgetRepository.find(request.groupId(), request.month())
                .orElseGet(request::toDomain);
        budget.changeAmount(request.amount());

        return GroupBudgetRes.from(budgetRepository.save(budget));
    }

    @Override
    @Transactional
    public void clear(GroupBudgetServiceClearReq request) {
        groupReader.requireAdmin(request.groupId(), request.adminId());

        budgetRepository.delete(request.groupId(), request.month());
    }

    @Override
    @Transactional(readOnly = true)
    public GroupBudgetUsageRes getUsage(GroupBudgetServiceMonthReq request) {
        BudgetGroup group = groupReader.getAsMember(request.groupId(), request.userId());
        MonthSpending spending = MonthSpending.of(
                recordReader.getMonthRecords(request.groupId(), request.userId(), request.month()));

        return GroupBudgetUsageRes.of(group, request.month(),
                statusOf(request.groupId(), request.month(), spending.spent()), spending);
    }

    // 멤버 확인과 쓴 돈은 부르는 쪽이 이미 읽은 것을 넘긴다. 같은 내역을 두 번 읽지 않기 위해서다
    @Override
    @Transactional(readOnly = true)
    public BudgetStatusRes getStatus(GroupBudgetServiceStatusReq request) {
        return BudgetStatusRes.from(statusOf(request.groupId(), request.month(), request.spent()));
    }

    @Override
    @Transactional(readOnly = true)
    public List<GroupBudgetRemainingRes> getRemainings(GroupBudgetServiceRemainingReq request) {
        return budgetRepository.findAll(request.spentByGroup().keySet(), request.month()).stream()
                .map(budget -> new GroupBudgetRemainingRes(budget.getGroupId(),
                        budget.remainingAfter(request.spentOf(budget.getGroupId()))))
                .toList();
    }

    private BudgetStatus statusOf(Long groupId, YearMonth month, BigInteger spent) {
        return BudgetStatus.of(budgetRepository.find(groupId, month), spent, month, LocalDate.now(clock));
    }
}

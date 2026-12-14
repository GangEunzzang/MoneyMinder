package com.moneyminder.domain.sharing.budget.adapter.in.web;

import com.moneyminder.domain.sharing.budget.adapter.in.web.dto.GroupBudgetReq;
import com.moneyminder.domain.sharing.budget.application.port.in.GroupBudgetQuery;
import com.moneyminder.domain.sharing.budget.application.port.in.GroupBudgetUseCase;
import com.moneyminder.domain.sharing.budget.application.port.in.dto.request.GroupBudgetServiceClearReq;
import com.moneyminder.domain.sharing.budget.application.port.in.dto.request.GroupBudgetServiceMonthReq;
import com.moneyminder.domain.sharing.budget.application.port.in.dto.response.GroupBudgetRes;
import com.moneyminder.domain.sharing.budget.application.port.in.dto.response.GroupBudgetUsageRes;
import com.moneyminder.global.annotation.CurrentUserId;
import com.moneyminder.global.response.DataResponse;
import jakarta.validation.Valid;
import java.time.YearMonth;
import lombok.RequiredArgsConstructor;
import org.springframework.format.annotation.DateTimeFormat;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

@RequiredArgsConstructor
@RequestMapping("/api/v1/share-groups/{groupId}/budgets/{yearMonth}")
@RestController
public class GroupBudgetController {

    private final GroupBudgetUseCase groupBudgetUseCase;
    private final GroupBudgetQuery groupBudgetQuery;

    @PutMapping
    public DataResponse<GroupBudgetRes> set(@CurrentUserId Long userId, @PathVariable Long groupId,
            @PathVariable @DateTimeFormat(pattern = "yyyy-MM") YearMonth yearMonth,
            @Valid @RequestBody GroupBudgetReq request) {
        return DataResponse.of(groupBudgetUseCase.set(request.toService(groupId, userId, yearMonth)));
    }

    @DeleteMapping
    public DataResponse<Void> clear(@CurrentUserId Long userId, @PathVariable Long groupId,
            @PathVariable @DateTimeFormat(pattern = "yyyy-MM") YearMonth yearMonth) {
        groupBudgetUseCase.clear(GroupBudgetServiceClearReq.builder()
                .groupId(groupId)
                .adminId(userId)
                .month(yearMonth)
                .build());

        return DataResponse.empty();
    }

    @GetMapping
    public DataResponse<GroupBudgetUsageRes> get(@CurrentUserId Long userId, @PathVariable Long groupId,
            @PathVariable @DateTimeFormat(pattern = "yyyy-MM") YearMonth yearMonth) {
        return DataResponse.of(groupBudgetQuery.getUsage(GroupBudgetServiceMonthReq.builder()
                .groupId(groupId)
                .userId(userId)
                .month(yearMonth)
                .build()));
    }
}

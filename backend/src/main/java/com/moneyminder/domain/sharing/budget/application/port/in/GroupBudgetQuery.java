package com.moneyminder.domain.sharing.budget.application.port.in;

import com.moneyminder.domain.sharing.budget.application.port.in.dto.request.GroupBudgetServiceMonthReq;
import com.moneyminder.domain.sharing.budget.application.port.in.dto.request.GroupBudgetServiceRemainingReq;
import com.moneyminder.domain.sharing.budget.application.port.in.dto.request.GroupBudgetServiceStatusReq;
import com.moneyminder.domain.sharing.budget.application.port.in.dto.response.BudgetStatusRes;
import com.moneyminder.domain.sharing.budget.application.port.in.dto.response.GroupBudgetRemainingRes;
import com.moneyminder.domain.sharing.budget.application.port.in.dto.response.GroupBudgetUsageRes;
import java.util.List;

public interface GroupBudgetQuery {

    GroupBudgetUsageRes getUsage(GroupBudgetServiceMonthReq request);

    BudgetStatusRes getStatus(GroupBudgetServiceStatusReq request);

    List<GroupBudgetRemainingRes> getRemainings(GroupBudgetServiceRemainingReq request);
}

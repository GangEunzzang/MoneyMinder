package com.moneyminder.domain.sharing.budget.application.port.in;

import com.moneyminder.domain.sharing.budget.application.port.in.dto.request.GroupBudgetServiceClearReq;
import com.moneyminder.domain.sharing.budget.application.port.in.dto.request.GroupBudgetServiceSetReq;
import com.moneyminder.domain.sharing.budget.application.port.in.dto.response.GroupBudgetRes;

public interface GroupBudgetUseCase {

    GroupBudgetRes set(GroupBudgetServiceSetReq request);

    void clear(GroupBudgetServiceClearReq request);
}

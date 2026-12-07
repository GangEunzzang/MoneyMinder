package com.moneyminder.domain.ledger.budget.application.port.in;

import com.moneyminder.domain.ledger.budget.application.port.in.dto.request.BudgetServiceSearchReq;
import com.moneyminder.domain.ledger.budget.application.port.in.dto.response.BudgetRes;
import java.util.List;

public interface BudgetQuery {

    BudgetRes getById(Long budgetId, Long userId);

    List<BudgetRes> getByUserIdAndSearch(Long userId, BudgetServiceSearchReq searchReq);
}

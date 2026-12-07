package com.moneyminder.domain.ledger.budget.application.port.in;

import com.moneyminder.domain.ledger.budget.application.port.in.dto.request.BudgetServiceCreateReq;
import com.moneyminder.domain.ledger.budget.application.port.in.dto.request.BudgetServiceUpdateReq;
import com.moneyminder.domain.ledger.budget.application.port.in.dto.response.BudgetServiceRes;

public interface BudgetUseCase {

    BudgetServiceRes create(BudgetServiceCreateReq request);

    BudgetServiceRes update(BudgetServiceUpdateReq request);

    void delete(Long budgetId, Long userId);

    void deleteAllByUser(Long userId);
}

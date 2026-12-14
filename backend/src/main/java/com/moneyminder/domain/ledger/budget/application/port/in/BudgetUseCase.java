package com.moneyminder.domain.ledger.budget.application.port.in;

import com.moneyminder.domain.ledger.budget.application.port.in.dto.request.BudgetServiceCreateReq;
import com.moneyminder.domain.ledger.budget.application.port.in.dto.request.BudgetServiceUpdateReq;
import com.moneyminder.domain.ledger.budget.application.port.in.dto.request.BudgetServiceWithdrawReq;
import com.moneyminder.domain.ledger.budget.application.port.in.dto.response.BudgetRes;

public interface BudgetUseCase {

    BudgetRes create(BudgetServiceCreateReq request);

    BudgetRes update(BudgetServiceUpdateReq request);

    void delete(Long budgetId, Long userId);

    void deleteAllByUser(BudgetServiceWithdrawReq request);
}

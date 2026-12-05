package com.moneyminder.domain.budget.application.port.in;

import com.moneyminder.domain.budget.application.port.in.dto.request.BudgetServiceSearchReq;
import com.moneyminder.domain.budget.application.port.in.dto.response.BudgetServiceRes;
import java.util.List;

public interface BudgetQuery {

    BudgetServiceRes getById(Long budgetId);

    List<BudgetServiceRes> getByEmailAndSearch(String email, BudgetServiceSearchReq searchReq);
}

package com.moneyminder.domain.ledger.budget.adapter.in.web;

import com.moneyminder.domain.ledger.budget.adapter.in.web.dto.BudgetCreateReq;
import com.moneyminder.domain.ledger.budget.adapter.in.web.dto.BudgetUpdateReq;
import com.moneyminder.domain.ledger.budget.application.port.in.BudgetQuery;
import com.moneyminder.domain.ledger.budget.application.port.in.BudgetUseCase;
import com.moneyminder.domain.ledger.budget.application.port.in.dto.request.BudgetServiceSearchReq;
import com.moneyminder.domain.ledger.budget.application.port.in.dto.response.BudgetServiceRes;
import com.moneyminder.global.annotation.CurrentUserId;
import com.moneyminder.global.response.DataResponse;
import jakarta.validation.Valid;
import java.util.List;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

@Slf4j
@RequiredArgsConstructor
@RequestMapping("/api/v1/budgets")
@RestController
public class BudgetController {

    private final BudgetUseCase budgetUseCase;
    private final BudgetQuery budgetQuery;

    @PostMapping
    public DataResponse<BudgetServiceRes> create(@CurrentUserId Long userId,
            @Valid @RequestBody BudgetCreateReq request) {
        return DataResponse.of(budgetUseCase.create(request.toService(userId)));
    }

    @PutMapping("/{budgetId}")
    public DataResponse<BudgetServiceRes> update(@CurrentUserId Long userId, @PathVariable Long budgetId,
            @Valid @RequestBody BudgetUpdateReq request) {
        return DataResponse.of(budgetUseCase.update(request.toService(budgetId, userId)));
    }

    @DeleteMapping("/{budgetId}")
    public DataResponse<Void> delete(@CurrentUserId Long userId, @PathVariable Long budgetId) {
        budgetUseCase.delete(budgetId, userId);

        return DataResponse.empty();
    }

    @GetMapping("/{budgetId}")
    public DataResponse<BudgetServiceRes> getById(@CurrentUserId Long userId, @PathVariable Long budgetId) {
        return DataResponse.of(budgetQuery.getById(budgetId, userId));
    }

    @GetMapping
    public DataResponse<List<BudgetServiceRes>> getMine(
            @CurrentUserId Long userId,
            @RequestParam(required = false) Integer year,
            @RequestParam(required = false) Integer month,
            @RequestParam(required = false) String categoryCode
    ) {
        BudgetServiceSearchReq searchReq = BudgetServiceSearchReq.from(categoryCode, year, month);

        return DataResponse.of(budgetQuery.getByUserIdAndSearch(userId, searchReq));
    }
}

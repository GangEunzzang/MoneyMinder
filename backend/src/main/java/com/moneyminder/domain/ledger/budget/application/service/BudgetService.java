package com.moneyminder.domain.ledger.budget.application.service;

import com.moneyminder.domain.ledger.budget.application.port.in.BudgetQuery;
import com.moneyminder.domain.ledger.budget.application.port.in.BudgetUseCase;
import com.moneyminder.domain.ledger.budget.application.port.in.dto.request.BudgetServiceCreateReq;
import com.moneyminder.domain.ledger.budget.application.port.in.dto.request.BudgetServiceSearchReq;
import com.moneyminder.domain.ledger.budget.application.port.in.dto.request.BudgetServiceUpdateReq;
import com.moneyminder.domain.ledger.budget.application.port.in.dto.request.BudgetServiceWithdrawReq;
import com.moneyminder.domain.ledger.budget.application.port.in.dto.response.BudgetRes;
import com.moneyminder.domain.ledger.budget.application.port.out.BudgetRepository;
import com.moneyminder.domain.ledger.budget.application.port.out.CategoryReader;
import com.moneyminder.domain.ledger.budget.domain.Budget;
import com.moneyminder.domain.ledger.budget.domain.BudgetCategory;
import com.moneyminder.global.exception.BaseException;
import com.moneyminder.global.exception.ResultCode;
import java.util.List;
import java.util.Map;
import java.util.Objects;
import java.util.Set;
import java.util.stream.Collectors;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Slf4j
@RequiredArgsConstructor
@Service
public class BudgetService implements BudgetUseCase, BudgetQuery {

    private final CategoryReader categoryReader;
    private final BudgetRepository budgetRepository;

    @Override
    @Transactional
    public BudgetRes create(BudgetServiceCreateReq request) {
        validateCategoryCode(request.categoryCode(), request.userId());

        BudgetServiceSearchReq search = BudgetServiceSearchReq.from(request.categoryCode(), request.year(),
                request.month());
        List<Budget> sameMonth = budgetRepository.findByUserIdAndSearch(request.userId(), search.toCond());

        // categoryCode 가 null(총액)이면 조회 조건에서 빠져 그 달 전체가 걸린다. 같은 대상만 본다.
        // 기기가 예산 번호를 잃으면 이미 있는 달을 새로 만들려 한다. 거절하면 고친 값이 조용히 사라진다.
        Budget budget = sameMonth.stream()
                .filter(found -> Objects.equals(found.getCategoryCode(), request.categoryCode()))
                .findFirst()
                .map(found -> {
                    found.changeAmount(request.amount());
                    return found;
                })
                .orElseGet(request::toDomain);

        return mapToServiceResponse(budgetRepository.save(budget));
    }

    @Override
    @Transactional
    public BudgetRes update(BudgetServiceUpdateReq request) {
        Budget budget = budgetRepository.getById(request.budgetId());

        budget.validateOwner(request.userId());
        budget.changeAmount(request.amount());

        budgetRepository.save(budget);

        return mapToServiceResponse(budget);
    }

    @Override
    @Transactional
    public void delete(Long budgetId, Long userId) {
        Budget budget = budgetRepository.getById(budgetId);

        budget.validateOwner(userId);

        budgetRepository.delete(budget);
    }

    @Override
    @Transactional(readOnly = true)
    public BudgetRes getById(Long budgetId, Long userId) {
        Budget budget = budgetRepository.findById(budgetId)
                .orElseThrow(() -> new BaseException(ResultCode.BUDGET_NOT_FOUND));

        budget.validateOwner(userId);

        return mapToServiceResponse(budget);
    }

    @Override
    @Transactional(readOnly = true)
    public List<BudgetRes> getByUserIdAndSearch(Long userId, BudgetServiceSearchReq searchReq) {
        List<Budget> budgets = budgetRepository.findByUserIdAndSearch(userId, searchReq.toCond());
        Map<String, BudgetCategory> categories = categoriesOf(budgets);

        return budgets.stream()
                .filter(budget -> budget.isTotal() || categories.containsKey(budget.getCategoryCode()))
                .map(budget -> mapToResponse(budget, categories.get(budget.getCategoryCode())))
                .toList();
    }

    /** 카테고리가 지워진 예산은 카테고리 없이 나간다. 목록에서는 앱이 총액 예산으로 읽으므로 뺀다. */
    private BudgetRes mapToResponse(Budget budget, BudgetCategory category) {
        if (category == null) {
            return BudgetRes.withoutCategory(budget);
        }

        return BudgetRes.from(budget, category);
    }

    private Map<String, BudgetCategory> categoriesOf(List<Budget> budgets) {
        Set<String> categoryCodes = budgets.stream()
                .filter(budget -> !budget.isTotal())
                .map(Budget::getCategoryCode)
                .collect(Collectors.toSet());

        return categoryReader.findByCodes(categoryCodes);
    }

    private BudgetRes mapToServiceResponse(Budget budget) {
        if (budget.isTotal()) {
            return BudgetRes.withoutCategory(budget);
        }

        return mapToResponse(budget,
                categoryReader.findByCodes(List.of(budget.getCategoryCode())).get(budget.getCategoryCode()));
    }

    /** 총액 예산은 카테고리가 없다. 없는 것을 검사하면 그 달 한도를 아예 세울 수 없다. */
    private void validateCategoryCode(String categoryCode, Long userId) {
        if (categoryCode == null) {
            return;
        }

        if (!categoryReader.isUsableBy(categoryCode, userId)) {
            throw new BaseException(ResultCode.CATEGORY_NOT_FOUND);
        }
    }

    @Transactional
    @Override
    public void deleteAllByUser(BudgetServiceWithdrawReq request) {
        budgetRepository.deleteAllByUserId(request.userId());
    }
}

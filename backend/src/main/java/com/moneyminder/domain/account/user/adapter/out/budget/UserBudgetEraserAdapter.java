package com.moneyminder.domain.account.user.adapter.out.budget;

import com.moneyminder.domain.ledger.budget.application.port.in.BudgetUseCase;
import com.moneyminder.domain.account.user.application.port.out.OwnedDataEraser;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Component;

@RequiredArgsConstructor
@Component
public class UserBudgetEraserAdapter implements OwnedDataEraser {

    private final BudgetUseCase budgetUseCase;

    @Override
    public void eraseAllOf(Long userId) {
        budgetUseCase.deleteAllByUser(userId);
    }
}

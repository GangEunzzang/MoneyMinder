package com.moneyminder.domain.ledger.budget.adapter.in.event;

import com.moneyminder.domain.account.user.domain.event.UserEvent;
import com.moneyminder.domain.ledger.budget.application.port.in.BudgetUseCase;
import com.moneyminder.domain.ledger.budget.application.port.in.dto.request.BudgetServiceWithdrawReq;
import lombok.RequiredArgsConstructor;
import org.springframework.context.event.EventListener;
import org.springframework.stereotype.Component;

@RequiredArgsConstructor
@Component
public class UserWithdrawnBudgetListener {

    private final BudgetUseCase budgetUseCase;

    @EventListener
    public void on(UserEvent.Withdrawn event) {
        budgetUseCase.deleteAllByUser(BudgetServiceWithdrawReq.builder()
                .userId(event.userId())
                .build());
    }
}

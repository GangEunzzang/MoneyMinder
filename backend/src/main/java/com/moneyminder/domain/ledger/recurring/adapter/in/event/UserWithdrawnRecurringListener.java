package com.moneyminder.domain.ledger.recurring.adapter.in.event;

import com.moneyminder.domain.account.user.domain.event.UserEvent;
import com.moneyminder.domain.ledger.recurring.application.port.in.RecurringUseCase;
import com.moneyminder.domain.ledger.recurring.application.port.in.dto.request.RecurringServiceWithdrawReq;
import lombok.RequiredArgsConstructor;
import org.springframework.context.event.EventListener;
import org.springframework.stereotype.Component;

@RequiredArgsConstructor
@Component
public class UserWithdrawnRecurringListener {

    private final RecurringUseCase recurringUseCase;

    @EventListener
    public void on(UserEvent.Withdrawn event) {
        recurringUseCase.deleteAllByUser(RecurringServiceWithdrawReq.builder()
                .userId(event.userId())
                .build());
    }
}

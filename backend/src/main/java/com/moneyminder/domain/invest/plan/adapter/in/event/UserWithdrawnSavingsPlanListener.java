package com.moneyminder.domain.invest.plan.adapter.in.event;

import com.moneyminder.domain.account.user.domain.event.UserEvent;
import com.moneyminder.domain.invest.plan.application.port.in.SavingsPlanUseCase;
import com.moneyminder.domain.invest.plan.application.port.in.dto.request.SavingsPlanServiceWithdrawReq;
import lombok.RequiredArgsConstructor;
import org.springframework.context.event.EventListener;
import org.springframework.stereotype.Component;

@RequiredArgsConstructor
@Component
public class UserWithdrawnSavingsPlanListener {

    private final SavingsPlanUseCase savingsPlanUseCase;

    @EventListener
    public void on(UserEvent.Withdrawn event) {
        savingsPlanUseCase.deleteAllByUser(SavingsPlanServiceWithdrawReq.builder()
                .userId(event.userId())
                .build());
    }
}

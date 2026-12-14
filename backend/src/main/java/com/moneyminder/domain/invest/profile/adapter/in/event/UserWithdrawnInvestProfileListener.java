package com.moneyminder.domain.invest.profile.adapter.in.event;

import com.moneyminder.domain.account.user.domain.event.UserEvent;
import com.moneyminder.domain.invest.profile.application.port.in.InvestProfileUseCase;
import com.moneyminder.domain.invest.profile.application.port.in.dto.request.InvestProfileServiceWithdrawReq;
import lombok.RequiredArgsConstructor;
import org.springframework.context.event.EventListener;
import org.springframework.stereotype.Component;

@RequiredArgsConstructor
@Component
public class UserWithdrawnInvestProfileListener {

    private final InvestProfileUseCase investProfileUseCase;

    @EventListener
    public void on(UserEvent.Withdrawn event) {
        investProfileUseCase.deleteAllByUser(InvestProfileServiceWithdrawReq.builder()
                .userId(event.userId())
                .build());
    }
}

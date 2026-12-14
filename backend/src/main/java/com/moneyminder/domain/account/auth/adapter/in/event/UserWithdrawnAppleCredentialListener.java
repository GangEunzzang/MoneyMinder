package com.moneyminder.domain.account.auth.adapter.in.event;

import com.moneyminder.domain.account.auth.application.port.in.AppleAuthUseCase;
import com.moneyminder.domain.account.auth.application.port.in.dto.request.AppleAuthServiceWithdrawReq;
import com.moneyminder.domain.account.user.domain.event.UserEvent;
import lombok.RequiredArgsConstructor;
import org.springframework.context.event.EventListener;
import org.springframework.stereotype.Component;

@RequiredArgsConstructor
@Component
public class UserWithdrawnAppleCredentialListener {

    private final AppleAuthUseCase appleAuthUseCase;

    @EventListener
    public void on(UserEvent.Withdrawn event) {
        appleAuthUseCase.forget(AppleAuthServiceWithdrawReq.builder()
                .userId(event.userId())
                .build());
    }
}

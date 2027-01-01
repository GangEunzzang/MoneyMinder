package com.moneyminder.domain.account.user.adapter.in.event;

import com.moneyminder.domain.account.user.application.port.in.WelcomeMailUseCase;
import com.moneyminder.domain.account.user.domain.event.UserEvent;
import lombok.RequiredArgsConstructor;
import org.springframework.scheduling.annotation.Async;
import org.springframework.stereotype.Component;
import org.springframework.transaction.event.TransactionPhase;
import org.springframework.transaction.event.TransactionalEventListener;

@RequiredArgsConstructor
@Component
public class WelcomeMailListener {

    private final WelcomeMailUseCase welcomeMailUseCase;

    @Async
    @TransactionalEventListener(phase = TransactionPhase.AFTER_COMMIT)
    public void on(UserEvent.Registered event) {
        welcomeMailUseCase.sendTo(event.userId());
    }
}

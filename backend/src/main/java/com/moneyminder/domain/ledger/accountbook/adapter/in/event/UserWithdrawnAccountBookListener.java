package com.moneyminder.domain.ledger.accountbook.adapter.in.event;

import com.moneyminder.domain.account.user.domain.event.UserEvent;
import com.moneyminder.domain.ledger.accountbook.application.port.in.AccountBookUseCase;
import com.moneyminder.domain.ledger.accountbook.application.port.in.dto.request.AccountBookServiceWithdrawReq;
import lombok.RequiredArgsConstructor;
import org.springframework.context.event.EventListener;
import org.springframework.stereotype.Component;

@RequiredArgsConstructor
@Component
public class UserWithdrawnAccountBookListener {

    private final AccountBookUseCase accountBookUseCase;

    @EventListener
    public void on(UserEvent.Withdrawn event) {
        accountBookUseCase.deleteAllByUser(AccountBookServiceWithdrawReq.builder()
                .userId(event.userId())
                .build());
    }
}

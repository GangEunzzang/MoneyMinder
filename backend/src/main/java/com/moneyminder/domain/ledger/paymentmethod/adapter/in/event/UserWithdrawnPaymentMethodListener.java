package com.moneyminder.domain.ledger.paymentmethod.adapter.in.event;

import com.moneyminder.domain.account.user.domain.event.UserEvent;
import com.moneyminder.domain.ledger.paymentmethod.application.port.in.PaymentMethodUseCase;
import com.moneyminder.domain.ledger.paymentmethod.application.port.in.dto.request.PaymentMethodServiceWithdrawReq;
import lombok.RequiredArgsConstructor;
import org.springframework.context.event.EventListener;
import org.springframework.stereotype.Component;

@RequiredArgsConstructor
@Component
public class UserWithdrawnPaymentMethodListener {

    private final PaymentMethodUseCase paymentMethodUseCase;

    @EventListener
    public void on(UserEvent.Withdrawn event) {
        paymentMethodUseCase.deleteAllByUser(PaymentMethodServiceWithdrawReq.builder()
                .userId(event.userId())
                .build());
    }
}

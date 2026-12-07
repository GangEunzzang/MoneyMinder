package com.moneyminder.domain.account.user.adapter.out.paymentmethod;

import com.moneyminder.domain.account.user.application.port.out.OwnedDataEraser;
import com.moneyminder.domain.ledger.paymentmethod.application.port.in.PaymentMethodUseCase;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Component;

@RequiredArgsConstructor
@Component
public class UserPaymentMethodEraserAdapter implements OwnedDataEraser {

    private final PaymentMethodUseCase paymentMethodUseCase;

    @Override
    public void eraseAllOf(Long userId) {
        paymentMethodUseCase.deleteAllByUser(userId);
    }
}

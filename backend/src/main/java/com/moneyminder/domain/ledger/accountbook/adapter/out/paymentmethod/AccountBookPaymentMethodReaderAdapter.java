package com.moneyminder.domain.ledger.accountbook.adapter.out.paymentmethod;

import com.moneyminder.domain.ledger.accountbook.application.port.out.PaymentMethodReader;
import com.moneyminder.domain.ledger.paymentmethod.application.port.in.PaymentMethodQuery;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Component;

@RequiredArgsConstructor
@Component
public class AccountBookPaymentMethodReaderAdapter implements PaymentMethodReader {

    private final PaymentMethodQuery query;

    @Override
    public boolean isOwnedBy(Long paymentMethodId, Long userId) {
        return query.isOwnedBy(paymentMethodId, userId);
    }
}

package com.moneyminder.domain.ledger.recurring.adapter.out.paymentmethod;

import com.moneyminder.domain.ledger.paymentmethod.application.port.in.PaymentMethodQuery;
import com.moneyminder.domain.ledger.recurring.application.port.out.PaymentMethodReader;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Component;

@RequiredArgsConstructor
@Component
public class RecurringPaymentMethodReaderAdapter implements PaymentMethodReader {

    private final PaymentMethodQuery query;

    @Override
    public boolean isOwnedBy(Long paymentMethodId, Long userId) {
        return query.isOwnedBy(paymentMethodId, userId);
    }
}

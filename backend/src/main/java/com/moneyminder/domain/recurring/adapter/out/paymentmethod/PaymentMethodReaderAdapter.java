package com.moneyminder.domain.recurring.adapter.out.paymentmethod;

import com.moneyminder.domain.paymentmethod.application.port.in.PaymentMethodQuery;
import com.moneyminder.domain.recurring.application.port.out.PaymentMethodReader;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Component;

@RequiredArgsConstructor
@Component("recurringPaymentMethodReaderAdapter")
public class PaymentMethodReaderAdapter implements PaymentMethodReader {

    private final PaymentMethodQuery query;

    @Override
    public boolean isOwnedBy(Long paymentMethodId, Long userId) {
        return query.isOwnedBy(paymentMethodId, userId);
    }
}

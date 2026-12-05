package com.moneyminder.domain.accountbook.adapter.out.paymentmethod;

import com.moneyminder.domain.accountbook.application.port.out.PaymentMethodReader;
import com.moneyminder.domain.paymentmethod.application.port.in.PaymentMethodQuery;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Component;

@RequiredArgsConstructor
@Component("accountBookPaymentMethodReaderAdapter")
public class PaymentMethodReaderAdapter implements PaymentMethodReader {

    private final PaymentMethodQuery query;

    @Override
    public boolean isOwnedBy(Long paymentMethodId, Long userId) {
        return query.isOwnedBy(paymentMethodId, userId);
    }
}

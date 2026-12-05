package com.moneyminder.domain.accountbook.application.port.out;

public interface PaymentMethodReader {

    boolean isOwnedBy(Long paymentMethodId, Long userId);
}

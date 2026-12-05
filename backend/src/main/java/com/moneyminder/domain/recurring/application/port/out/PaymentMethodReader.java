package com.moneyminder.domain.recurring.application.port.out;

public interface PaymentMethodReader {

    boolean isOwnedBy(Long paymentMethodId, Long userId);
}

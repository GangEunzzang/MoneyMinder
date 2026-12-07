package com.moneyminder.domain.ledger.recurring.application.port.out;

public interface PaymentMethodReader {

    boolean isOwnedBy(Long paymentMethodId, Long userId);
}

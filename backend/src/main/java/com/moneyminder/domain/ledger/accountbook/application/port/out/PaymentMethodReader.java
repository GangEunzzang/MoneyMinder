package com.moneyminder.domain.ledger.accountbook.application.port.out;

public interface PaymentMethodReader {

    boolean isOwnedBy(Long paymentMethodId, Long userId);
}

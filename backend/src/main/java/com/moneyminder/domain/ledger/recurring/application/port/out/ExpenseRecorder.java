package com.moneyminder.domain.ledger.recurring.application.port.out;

import java.math.BigInteger;
import java.time.LocalDate;

public interface ExpenseRecorder {

    void record(Long userId, String categoryCode, BigInteger amount, LocalDate date, String merchant,
            Long paymentMethodId);
}

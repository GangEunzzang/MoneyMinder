package com.moneyminder.domain.recurring.application.port.out;

import java.math.BigInteger;
import java.time.LocalDate;

public interface ExpenseRecorder {

    void record(String userEmail, String categoryCode, BigInteger amount, LocalDate date, String merchant,
            Long paymentMethodId);
}

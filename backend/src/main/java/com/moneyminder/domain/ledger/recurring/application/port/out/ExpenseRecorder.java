package com.moneyminder.domain.ledger.recurring.application.port.out;

import com.moneyminder.domain.ledger.recurring.domain.Recurring;
import java.time.YearMonth;

public interface ExpenseRecorder {

    void record(Recurring recurring, YearMonth month);
}

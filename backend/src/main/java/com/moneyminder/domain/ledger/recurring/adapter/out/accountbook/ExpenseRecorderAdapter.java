package com.moneyminder.domain.ledger.recurring.adapter.out.accountbook;

import com.moneyminder.domain.ledger.accountbook.application.port.in.AccountBookUseCase;
import com.moneyminder.domain.ledger.accountbook.application.port.in.dto.request.AccountBookServiceAutoRecordReq;
import com.moneyminder.domain.ledger.recurring.application.port.out.ExpenseRecorder;
import java.math.BigInteger;
import java.time.LocalDate;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Component;

@RequiredArgsConstructor
@Component
public class ExpenseRecorderAdapter implements ExpenseRecorder {

    private final AccountBookUseCase accountBookUseCase;

    @Override
    public void record(Long userId, String categoryCode, BigInteger amount, LocalDate date, String merchant,
            Long paymentMethodId) {
        accountBookUseCase.autoRecord(
                new AccountBookServiceAutoRecordReq(userId, categoryCode, amount, date, merchant, paymentMethodId));
    }
}

package com.moneyminder.domain.recurring.adapter.out.accountbook;

import com.moneyminder.domain.accountbook.application.port.in.AccountBookUseCase;
import com.moneyminder.domain.accountbook.application.port.in.dto.request.AccountBookServiceAutoRecordReq;
import com.moneyminder.domain.recurring.application.port.out.ExpenseRecorder;
import java.math.BigInteger;
import java.time.LocalDate;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Component;

@RequiredArgsConstructor
@Component
public class ExpenseRecorderAdapter implements ExpenseRecorder {

    private final AccountBookUseCase accountBookUseCase;

    @Override
    public void record(String userEmail, String categoryCode, BigInteger amount, LocalDate date, String merchant,
            Long paymentMethodId) {
        accountBookUseCase.autoRecord(
                new AccountBookServiceAutoRecordReq(userEmail, categoryCode, amount, date, merchant, paymentMethodId));
    }
}

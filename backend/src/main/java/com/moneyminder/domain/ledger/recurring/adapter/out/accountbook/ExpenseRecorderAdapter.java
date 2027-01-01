package com.moneyminder.domain.ledger.recurring.adapter.out.accountbook;

import com.moneyminder.domain.ledger.accountbook.application.port.in.AccountBookUseCase;
import com.moneyminder.domain.ledger.accountbook.application.port.in.dto.request.AccountBookServiceAutoRecordReq;
import com.moneyminder.domain.ledger.recurring.application.port.out.ExpenseRecorder;
import com.moneyminder.domain.ledger.recurring.domain.Recurring;
import java.time.YearMonth;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Component;

@RequiredArgsConstructor
@Component
public class ExpenseRecorderAdapter implements ExpenseRecorder {

    private final AccountBookUseCase accountBookUseCase;

    @Override
    public void record(Recurring recurring, YearMonth month) {
        accountBookUseCase.autoRecord(AccountBookServiceAutoRecordReq.builder()
                .userId(recurring.getUserId())
                .categoryCode(recurring.getCategoryCode())
                .amount(recurring.getAmount())
                .transactionDate(recurring.billingDateOf(month))
                .merchant(recurring.getName())
                .paymentMethodId(recurring.getPaymentMethodId())
                .occurrenceKey(recurring.occurrenceKeyOf(month))
                .build());
    }
}

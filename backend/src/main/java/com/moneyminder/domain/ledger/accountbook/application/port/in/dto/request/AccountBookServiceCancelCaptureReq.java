package com.moneyminder.domain.ledger.accountbook.application.port.in.dto.request;

import com.moneyminder.domain.ledger.accountbook.domain.AccountBook;
import java.math.BigInteger;
import java.time.LocalDate;
import lombok.Builder;

@Builder
public record AccountBookServiceCancelCaptureReq(
        Long userId,
        String captureKey,
        String merchant,
        BigInteger amount,
        LocalDate transactionDate,
        Long paymentMethodId
) {
    public boolean hasCaptureKey() {
        return captureKey != null && !captureKey.isBlank();
    }

    public boolean matches(AccountBook accountBook) {
        return accountBook.matchesCapture(amount, merchant, paymentMethodId);
    }
}

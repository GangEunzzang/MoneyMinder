package com.moneyminder.domain.ledger.accountbook.domain.event;

import com.moneyminder.domain.ledger.accountbook.domain.AccountBook;
import java.time.LocalDate;

public record AccountBookRecorded(
        Long accountId,
        Long userId,
        Long paymentMethodId,
        LocalDate transactionDate,
        boolean needsReview
) {

    public static AccountBookRecorded from(AccountBook accountBook) {
        return new AccountBookRecorded(accountBook.getAccountId(), accountBook.getUserId(),
                accountBook.getPaymentMethodId(), accountBook.getTransactionDate(), accountBook.isNeedsReview());
    }
}

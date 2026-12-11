package com.moneyminder.domain.ledger.accountbook.domain.event;

import com.moneyminder.domain.ledger.accountbook.domain.AccountBook;
import java.time.LocalDate;

public record AccountBookReviewed(
        Long accountId,
        Long userId,
        Long paymentMethodId,
        LocalDate transactionDate
) {

    public static AccountBookReviewed from(AccountBook accountBook) {
        return new AccountBookReviewed(accountBook.getAccountId(), accountBook.getUserId(),
                accountBook.getPaymentMethodId(), accountBook.getTransactionDate());
    }
}

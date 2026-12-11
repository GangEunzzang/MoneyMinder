package com.moneyminder.domain.ledger.accountbook.domain.event;

import com.moneyminder.domain.ledger.accountbook.domain.AccountBook;
import java.time.LocalDate;

public record AccountBookUpdated(
        Long accountId,
        Long userId,
        LocalDate transactionDate
) {

    public static AccountBookUpdated from(AccountBook accountBook) {
        return new AccountBookUpdated(accountBook.getAccountId(), accountBook.getUserId(),
                accountBook.getTransactionDate());
    }
}

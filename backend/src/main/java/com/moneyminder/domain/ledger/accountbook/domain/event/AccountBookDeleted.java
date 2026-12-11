package com.moneyminder.domain.ledger.accountbook.domain.event;

import com.moneyminder.domain.ledger.accountbook.domain.AccountBook;

public record AccountBookDeleted(
        Long accountId,
        Long userId
) {

    public static AccountBookDeleted from(AccountBook accountBook) {
        return new AccountBookDeleted(accountBook.getAccountId(), accountBook.getUserId());
    }
}

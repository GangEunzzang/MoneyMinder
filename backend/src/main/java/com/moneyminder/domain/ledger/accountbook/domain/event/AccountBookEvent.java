package com.moneyminder.domain.ledger.accountbook.domain.event;

import com.moneyminder.domain.ledger.accountbook.domain.AccountBook;
import java.time.LocalDate;

public sealed interface AccountBookEvent {

    Long accountId();

    record Recorded(
            Long accountId,
            Long userId,
            Long paymentMethodId,
            LocalDate transactionDate,
            boolean needsReview
    ) implements AccountBookEvent {

        public static Recorded from(AccountBook accountBook) {
            return new Recorded(accountBook.getAccountId(), accountBook.getUserId(),
                    accountBook.getPaymentMethodId(), accountBook.getTransactionDate(), accountBook.isNeedsReview());
        }
    }

    record Reviewed(
            Long accountId,
            Long userId,
            Long paymentMethodId,
            LocalDate transactionDate
    ) implements AccountBookEvent {

        public static Reviewed from(AccountBook accountBook) {
            return new Reviewed(accountBook.getAccountId(), accountBook.getUserId(),
                    accountBook.getPaymentMethodId(), accountBook.getTransactionDate());
        }
    }

    record Updated(
            Long accountId,
            Long userId,
            LocalDate transactionDate
    ) implements AccountBookEvent {

        public static Updated from(AccountBook accountBook) {
            return new Updated(accountBook.getAccountId(), accountBook.getUserId(),
                    accountBook.getTransactionDate());
        }
    }

    record Deleted(
            Long accountId,
            Long userId
    ) implements AccountBookEvent {

        public static Deleted from(AccountBook accountBook) {
            return new Deleted(accountBook.getAccountId(), accountBook.getUserId());
        }
    }
}

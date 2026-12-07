package com.moneyminder.domain.ledger.accountbook.application.port.in.dto.response;

import com.moneyminder.domain.ledger.accountbook.domain.AccountBook;
import com.moneyminder.domain.ledger.accountbook.domain.AccountBookCategory;
import com.moneyminder.domain.ledger.accountbook.domain.type.RecordSource;
import com.moneyminder.domain.ledger.accountbook.domain.type.TransactionType;
import java.math.BigInteger;
import java.time.LocalDate;
import java.time.LocalDateTime;
import lombok.Builder;

public record AccountBookDefaultRes(

        Long accountId,

        BigInteger amount,

        LocalDate transactionDate,

        String memo,

        Long paymentMethodId,

        String merchant,

        boolean autoRecorded,
        RecordSource source,
        LocalDateTime occurredAt,
        boolean needsReview,

        String categoryCode,

        String categoryName,

        TransactionType categoryType
) {

    @Builder
    public AccountBookDefaultRes {
        source = source == null ? RecordSource.MANUAL : source;
        categoryCode = categoryCode == null ? AccountBookCategory.UNCLASSIFIED_CODE : categoryCode;
        categoryName = categoryName == null ? AccountBookCategory.UNCLASSIFIED_NAME : categoryName;
        categoryType = categoryType == null ? TransactionType.ETC : categoryType;
    }

    public static AccountBookDefaultRes fromDomain(AccountBook accountBook, AccountBookCategory category) {
        return AccountBookDefaultRes.builder()
                .accountId(accountBook.getAccountId())
                .amount(accountBook.getAmount())
                .transactionDate(accountBook.getTransactionDate())
                .memo(accountBook.getMemo())
                .paymentMethodId(accountBook.getPaymentMethodId())
                .merchant(accountBook.getMerchant())
                .autoRecorded(accountBook.isAutoRecorded())
                .source(accountBook.getSource())
                .occurredAt(accountBook.getOccurredAt())
                .needsReview(accountBook.isNeedsReview())
                .categoryCode(category.categoryCode())
                .categoryName(category.categoryName())
                .categoryType(accountBook.getTransactionType())
                .build();
    }
}

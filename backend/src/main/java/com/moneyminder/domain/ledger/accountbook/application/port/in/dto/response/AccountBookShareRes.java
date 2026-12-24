package com.moneyminder.domain.ledger.accountbook.application.port.in.dto.response;

import com.moneyminder.domain.ledger.accountbook.domain.AccountBook;
import com.moneyminder.domain.ledger.accountbook.domain.AccountBookCategory;
import java.math.BigInteger;
import java.time.LocalDate;
import lombok.Builder;

@Builder
public record AccountBookShareRes(
        Long accountId,
        Long userId,
        BigInteger amount,
        LocalDate transactionDate,
        String merchant,
        String categoryCode,
        String categoryName,
        String categoryType,
        boolean defaultCategory,
        boolean needsReview,
        Long paymentMethodId
) {

    public static AccountBookShareRes from(AccountBook accountBook, AccountBookCategory category) {
        return AccountBookShareRes.builder()
                .accountId(accountBook.getAccountId())
                .userId(accountBook.getUserId())
                .amount(accountBook.getAmount())
                .transactionDate(accountBook.getTransactionDate())
                .merchant(accountBook.getMerchant())
                .categoryCode(category.categoryCode())
                .categoryName(category.categoryName())
                .categoryType(accountBook.getTransactionType().name())
                .defaultCategory(category.defaultCategory())
                .needsReview(accountBook.isNeedsReview())
                .paymentMethodId(accountBook.getPaymentMethodId())
                .build();
    }
}

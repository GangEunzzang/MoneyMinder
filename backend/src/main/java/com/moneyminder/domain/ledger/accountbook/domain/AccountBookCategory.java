package com.moneyminder.domain.ledger.accountbook.domain;

import com.moneyminder.domain.ledger.accountbook.domain.type.TransactionType;

public record AccountBookCategory(
        String categoryCode,
        String categoryName,
        TransactionType transactionType,
        boolean defaultCategory
) {

    public static final String UNCLASSIFIED_CODE = "DEFAULT_CODE";
    public static final String UNCLASSIFIED_NAME = "기본 카테고리";

    /**
     * 카테고리가 지워졌거나 없는 거래는 이 카테고리로 보여준다.
     */
    public static AccountBookCategory unclassified() {
        return new AccountBookCategory(UNCLASSIFIED_CODE, UNCLASSIFIED_NAME, TransactionType.ETC, false);
    }
}

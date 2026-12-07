package com.moneyminder.domain.ledger.accountbook.domain.type;

import java.util.Arrays;
import lombok.Getter;
import lombok.RequiredArgsConstructor;

@Getter
@RequiredArgsConstructor
public enum TransactionType {

    INCOME("수입", "001"),
    EXPENSE("지출", "002"),
    ETC("기타", "999");

    private final String description;
    private final String dbCode;

    public static TransactionType fromDbCode(String dbCode) {
        return Arrays.stream(TransactionType.values())
                .filter(transactionType -> transactionType.getDbCode().equals(dbCode))
                .findFirst()
                .orElse(ETC);
    }

    public static TransactionType fromValue(String value) {
        return Arrays.stream(TransactionType.values())
                .filter(transactionType -> transactionType.name().equalsIgnoreCase(value))
                .findFirst()
                .orElse(ETC);
    }
}

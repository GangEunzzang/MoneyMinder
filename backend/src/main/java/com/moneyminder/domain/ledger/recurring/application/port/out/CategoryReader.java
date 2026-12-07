package com.moneyminder.domain.ledger.recurring.application.port.out;

public interface CategoryReader {

    boolean isUsableBy(String categoryCode, Long userId);
}

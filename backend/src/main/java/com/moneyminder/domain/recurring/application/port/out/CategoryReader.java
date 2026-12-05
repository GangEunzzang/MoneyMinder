package com.moneyminder.domain.recurring.application.port.out;

public interface CategoryReader {

    boolean isUsableBy(String categoryCode, Long userId);
}

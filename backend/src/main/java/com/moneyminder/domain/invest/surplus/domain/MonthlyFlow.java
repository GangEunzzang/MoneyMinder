package com.moneyminder.domain.invest.surplus.domain;

public record MonthlyFlow(
        int year,
        int month,
        long income,
        long expense
) {

    public long surplus() {
        return income - expense;
    }

    public boolean hasActivity() {
        return income != 0 || expense != 0;
    }
}

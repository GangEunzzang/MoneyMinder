package com.moneyminder.domain.invest.surplus.application.port.in.dto.response;

import com.moneyminder.domain.invest.surplus.domain.MonthlyFlow;
import com.moneyminder.domain.invest.surplus.domain.Surplus;
import java.util.List;

public record SurplusServiceRes(
        long average,
        long income,
        long expense,
        boolean enough,
        List<Month> months
) {

    public record Month(
            int year,
            int month,
            long income,
            long expense,
            long surplus
    ) {

        public static Month from(MonthlyFlow flow) {
            return new Month(flow.year(), flow.month(), flow.income(), flow.expense(), flow.surplus());
        }
    }

    public static SurplusServiceRes from(Surplus surplus) {
        return new SurplusServiceRes(
                surplus.average(),
                surplus.income(),
                surplus.expense(),
                surplus.isEnough(),
                surplus.getMonths().stream().map(Month::from).toList());
    }
}

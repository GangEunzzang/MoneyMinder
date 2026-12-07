package com.moneyminder.domain.invest.surplus.application.port.in.dto.response;

import com.moneyminder.domain.invest.surplus.domain.MonthlyFlow;
import com.moneyminder.domain.invest.surplus.domain.Surplus;
import java.util.List;
import lombok.Builder;

@Builder
public record SurplusRes(
        long average,
        long income,
        long expense,
        boolean enough,
        List<Month> months
) {

    @Builder
    public record Month(
            int year,
            int month,
            long income,
            long expense,
            long surplus
    ) {

        public static Month from(MonthlyFlow flow) {
            return Month.builder()
                    .year(flow.year())
                    .month(flow.month())
                    .income(flow.income())
                    .expense(flow.expense())
                    .surplus(flow.surplus())
                    .build();
        }
    }

    public static SurplusRes from(Surplus surplus) {
        return SurplusRes.builder()
                .average(surplus.average())
                .income(surplus.income())
                .expense(surplus.expense())
                .enough(surplus.isEnough())
                .months(surplus.getMonths().stream().map(Month::from).toList())
                .build();
    }
}

package com.moneyminder.domain.ledger.accountbook.application.port.in.dto.response;

import com.moneyminder.domain.ledger.accountbook.domain.AmountByDate;
import com.moneyminder.domain.ledger.accountbook.domain.type.TransactionType;
import com.moneyminder.global.util.TimeUtils;
import java.math.BigInteger;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import lombok.Builder;

@Builder
public record AccountBookMonthSummaryRes(
        Integer year,
        Integer month,
        BigInteger monthTotalIncome,
        BigInteger monthTotalExpense,
        Map<Integer, WeekSummary> weeklySummary
) {

    @Builder
    public record WeekSummary(
            BigInteger weekTotalIncome,
            BigInteger weekTotalExpense
    ) {

        public static WeekSummary from(List<AmountByDate> weekTotals) {
            return WeekSummary.builder()
                    .weekTotalIncome(sumOf(weekTotals, TransactionType.INCOME))
                    .weekTotalExpense(sumOf(weekTotals, TransactionType.EXPENSE))
                    .build();
        }
    }

    public static AccountBookMonthSummaryRes from(Integer year, Integer month, List<AmountByDate> dailyTotals) {
        return AccountBookMonthSummaryRes.builder()
                .year(year)
                .month(month)
                .monthTotalIncome(sumOf(dailyTotals, TransactionType.INCOME))
                .monthTotalExpense(sumOf(dailyTotals, TransactionType.EXPENSE))
                .weeklySummary(weeklySummaryOf(year, month, dailyTotals))
                .build();
    }

    private static Map<Integer, WeekSummary> weeklySummaryOf(Integer year, Integer month,
            List<AmountByDate> dailyTotals) {
        Map<Integer, WeekSummary> weeklySummary = new HashMap<>();
        List<TimeUtils.Week> weeks = TimeUtils.getWeeksOfMonth(year, month);

        for (int index = 0; index < weeks.size(); index++) {
            TimeUtils.Week week = weeks.get(index);
            List<AmountByDate> weekTotals = dailyTotals.stream()
                    .filter(daily -> week.contains(daily.transactionDate()))
                    .toList();

            weeklySummary.put(index + 1, WeekSummary.from(weekTotals));
        }

        return weeklySummary;
    }

    private static BigInteger sumOf(List<AmountByDate> totals, TransactionType transactionType) {
        return totals.stream()
                .filter(daily -> transactionType.equals(daily.transactionType()))
                .map(AmountByDate::total)
                .reduce(BigInteger.ZERO, BigInteger::add);
    }
}

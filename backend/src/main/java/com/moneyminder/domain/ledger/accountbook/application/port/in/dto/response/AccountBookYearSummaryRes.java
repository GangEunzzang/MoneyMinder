package com.moneyminder.domain.ledger.accountbook.application.port.in.dto.response;

import com.moneyminder.domain.ledger.accountbook.domain.AmountByMonth;
import com.moneyminder.domain.ledger.accountbook.domain.type.TransactionType;
import java.math.BigInteger;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import lombok.Builder;

@Builder
public record AccountBookYearSummaryRes(
        Integer year,
        BigInteger yearTotalIncome,
        BigInteger yearTotalExpense,
        Map<Integer, MonthSummary> monthlySummary
) {

    @Builder
    public record MonthSummary(
            BigInteger monthTotalIncome,
            BigInteger monthTotalExpense
    ) {

        public static MonthSummary from(List<AmountByMonth> monthlyTotals, int month) {
            return MonthSummary.builder()
                    .monthTotalIncome(totalOfMonth(monthlyTotals, month, TransactionType.INCOME))
                    .monthTotalExpense(totalOfMonth(monthlyTotals, month, TransactionType.EXPENSE))
                    .build();
        }
    }

    public static AccountBookYearSummaryRes from(Integer year, List<AmountByMonth> monthlyTotals) {
        Map<Integer, MonthSummary> monthlySummary = new HashMap<>();
        BigInteger yearTotalIncome = BigInteger.ZERO;
        BigInteger yearTotalExpense = BigInteger.ZERO;

        for (int month = 1; month <= 12; month++) {
            MonthSummary summary = MonthSummary.from(monthlyTotals, month);

            monthlySummary.put(month, summary);
            yearTotalIncome = yearTotalIncome.add(summary.monthTotalIncome());
            yearTotalExpense = yearTotalExpense.add(summary.monthTotalExpense());
        }

        return AccountBookYearSummaryRes.builder()
                .year(year)
                .yearTotalIncome(yearTotalIncome)
                .yearTotalExpense(yearTotalExpense)
                .monthlySummary(monthlySummary)
                .build();
    }

    private static BigInteger totalOfMonth(List<AmountByMonth> monthlyTotals, int month,
            TransactionType transactionType) {
        return monthlyTotals.stream()
                .filter(monthly -> monthly.month() != null && monthly.month() == month)
                .filter(monthly -> transactionType.equals(monthly.transactionType()))
                .map(AmountByMonth::total)
                .reduce(BigInteger.ZERO, BigInteger::add);
    }
}

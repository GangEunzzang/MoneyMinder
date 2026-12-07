package com.moneyminder.domain.invest.surplus.adapter.out.accountbook;

import com.moneyminder.domain.ledger.accountbook.application.port.in.AccountBookQuery;
import com.moneyminder.domain.ledger.accountbook.application.port.in.dto.response.AccountBookYearSummaryRes;
import com.moneyminder.domain.invest.surplus.application.port.out.MonthlyFlowReader;
import com.moneyminder.domain.invest.surplus.domain.MonthlyFlow;
import java.time.YearMonth;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Component;

@RequiredArgsConstructor
@Component
public class MonthlyFlowReaderAdapter implements MonthlyFlowReader {

    private final AccountBookQuery accountBookQuery;

    @Override
    public List<MonthlyFlow> read(Long userId, List<YearMonth> months) {
        Map<Integer, AccountBookYearSummaryRes> summaries = new HashMap<>();

        return months.stream()
                .map(month -> toFlow(month, summaries.computeIfAbsent(month.getYear(),
                        year -> accountBookQuery.getYearSummary(userId, year))))
                .toList();
    }

    private MonthlyFlow toFlow(YearMonth month, AccountBookYearSummaryRes summary) {
        AccountBookYearSummaryRes.MonthSummary monthSummary = summary.monthlySummary().get(month.getMonthValue());

        return new MonthlyFlow(month.getYear(), month.getMonthValue(),
                monthSummary.monthTotalIncome().longValue(), monthSummary.monthTotalExpense().longValue());
    }
}

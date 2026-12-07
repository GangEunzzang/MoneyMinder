package com.moneyminder.domain.invest.surplus.application.port.out;

import com.moneyminder.domain.invest.surplus.domain.MonthlyFlow;
import java.time.YearMonth;
import java.util.List;

public interface MonthlyFlowReader {

    List<MonthlyFlow> read(Long userId, List<YearMonth> months);
}

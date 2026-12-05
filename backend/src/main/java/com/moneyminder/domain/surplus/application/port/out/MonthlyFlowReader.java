package com.moneyminder.domain.surplus.application.port.out;

import com.moneyminder.domain.surplus.domain.MonthlyFlow;
import java.time.YearMonth;
import java.util.List;

public interface MonthlyFlowReader {

    List<MonthlyFlow> read(Long userId, List<YearMonth> months);
}

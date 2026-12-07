package com.moneyminder.domain.invest.surplus.application.service;

import com.moneyminder.domain.invest.surplus.application.port.in.SurplusQuery;
import com.moneyminder.domain.invest.surplus.application.port.in.dto.response.SurplusServiceRes;
import com.moneyminder.domain.invest.surplus.application.port.out.MonthlyFlowReader;
import com.moneyminder.domain.invest.surplus.domain.Surplus;
import java.time.Clock;
import java.time.YearMonth;
import java.util.List;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Slf4j
@RequiredArgsConstructor
@Service
public class SurplusService implements SurplusQuery {

    private final MonthlyFlowReader monthlyFlowReader;
    private final Clock clock;

    @Override
    @Transactional(readOnly = true)
    public SurplusServiceRes getRecent(Long userId, int months) {
        List<YearMonth> window = Surplus.windowBefore(YearMonth.now(clock), months);

        return SurplusServiceRes.from(Surplus.of(monthlyFlowReader.read(userId, window)));
    }
}

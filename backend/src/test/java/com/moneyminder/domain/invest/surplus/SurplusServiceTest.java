package com.moneyminder.domain.invest.surplus;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.BDDMockito.given;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.times;
import static org.mockito.Mockito.verify;

import com.moneyminder.domain.invest.surplus.adapter.out.accountbook.MonthlyFlowReaderAdapter;
import com.moneyminder.domain.invest.surplus.application.port.in.dto.response.SurplusRes;
import com.moneyminder.domain.invest.surplus.application.service.SurplusService;
import com.moneyminder.domain.ledger.accountbook.application.port.in.AccountBookQuery;
import com.moneyminder.domain.ledger.accountbook.application.port.in.dto.response.AccountBookYearSummaryRes;
import com.moneyminder.global.exception.BaseException;
import com.moneyminder.global.exception.ResultCode;
import java.math.BigInteger;
import java.time.Clock;
import java.time.LocalDate;
import java.time.ZoneId;
import java.util.HashMap;
import java.util.Map;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;

class SurplusServiceTest {

    private static final Long USER_ID = 7L;
    private static final ZoneId ZONE = ZoneId.of("Asia/Seoul");

    private AccountBookQuery accountBookQuery;
    private SurplusService surplusService;

    @BeforeEach
    void setUp() {
        Clock clock = Clock.fixed(LocalDate.of(2027, 2, 10).atStartOfDay(ZONE).toInstant(), ZONE);

        accountBookQuery = mock(AccountBookQuery.class);
        surplusService = new SurplusService(new MonthlyFlowReaderAdapter(accountBookQuery), clock);
    }

    @DisplayName("기간이 해를 넘으면 두 해의 요약을 한 번씩만 읽어 이어 붙인다.")
    @Test
    void whenWindowSpansTwoYears_thenReadsEachYearOnce() {
        given(accountBookQuery.getYearSummary(USER_ID, 2026)).willReturn(yearOf(2026, Map.of(
                11, new long[]{3_000_000, 2_000_000},
                12, new long[]{3_300_000, 2_500_000})));
        given(accountBookQuery.getYearSummary(USER_ID, 2027)).willReturn(yearOf(2027, Map.of(
                1, new long[]{3_000_000, 1_500_000},
                2, new long[]{9_999_999, 1})));

        SurplusRes response = surplusService.getRecent(USER_ID, 3);

        assertThat(response.months()).extracting(SurplusRes.Month::year, SurplusRes.Month::month)
                .containsExactly(
                        org.assertj.core.groups.Tuple.tuple(2026, 11),
                        org.assertj.core.groups.Tuple.tuple(2026, 12),
                        org.assertj.core.groups.Tuple.tuple(2027, 1));
        assertThat(response.months()).extracting(SurplusRes.Month::surplus)
                .containsExactly(1_000_000L, 800_000L, 1_500_000L);
        assertThat(response.income()).isEqualTo(3_100_000);
        assertThat(response.expense()).isEqualTo(2_000_000);
        assertThat(response.average()).isEqualTo(1_100_000);
        assertThat(response.enough()).isTrue();
        verify(accountBookQuery, times(1)).getYearSummary(USER_ID, 2026);
        verify(accountBookQuery, times(1)).getYearSummary(USER_ID, 2027);
    }

    @DisplayName("가계부가 비어 있으면 달은 그대로 나오고 금액은 전부 0 이다.")
    @Test
    void whenLedgerIsEmpty_thenZeros() {
        given(accountBookQuery.getYearSummary(eq(USER_ID), any()))
                .willAnswer(call -> yearOf(call.getArgument(1), Map.of()));

        SurplusRes response = surplusService.getRecent(USER_ID, 3);

        assertThat(response.months()).hasSize(3);
        assertThat(response.average()).isZero();
        assertThat(response.income()).isZero();
        assertThat(response.expense()).isZero();
        assertThat(response.enough()).isFalse();
    }

    @DisplayName("범위를 벗어난 기간은 가계부를 읽기 전에 거부한다.")
    @Test
    void whenMonthsOutOfRange_thenRejected() {
        assertThatThrownBy(() -> surplusService.getRecent(USER_ID, 13))
                .isInstanceOf(BaseException.class)
                .hasFieldOrPropertyWithValue("resultCode", ResultCode.SURPLUS_INVALID_MONTHS);
    }

    private AccountBookYearSummaryRes yearOf(int year, Map<Integer, long[]> amounts) {
        Map<Integer, AccountBookYearSummaryRes.MonthSummary> monthly = new HashMap<>();

        for (int month = 1; month <= 12; month++) {
            long[] amount = amounts.getOrDefault(month, new long[]{0, 0});
            monthly.put(month, AccountBookYearSummaryRes.MonthSummary.builder()
                    .monthTotalIncome(BigInteger.valueOf(amount[0]))
                    .monthTotalExpense(BigInteger.valueOf(amount[1]))
                    .build());
        }

        return AccountBookYearSummaryRes.builder().year(year).monthlySummary(monthly).build();
    }
}

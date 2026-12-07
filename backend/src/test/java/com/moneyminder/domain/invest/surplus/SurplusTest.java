package com.moneyminder.domain.invest.surplus;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import com.moneyminder.domain.invest.surplus.domain.MonthlyFlow;
import com.moneyminder.domain.invest.surplus.domain.Surplus;
import com.moneyminder.global.exception.BaseException;
import com.moneyminder.global.exception.ResultCode;
import java.time.YearMonth;
import java.util.List;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.ValueSource;

class SurplusTest {

    @DisplayName("이번 달은 빼고 지난달부터 거슬러 올라가며, 해가 바뀌어도 오래된 달부터 늘어놓는다.")
    @Test
    void windowSpansYearBoundary() {
        List<YearMonth> window = Surplus.windowBefore(YearMonth.of(2027, 2), 3);

        assertThat(window).containsExactly(YearMonth.of(2026, 11), YearMonth.of(2026, 12), YearMonth.of(2027, 1));
    }

    @DisplayName("12개월을 보면 지난해 같은 달부터 지난달까지다.")
    @Test
    void windowOfTwelveMonths() {
        List<YearMonth> window = Surplus.windowBefore(YearMonth.of(2026, 12), 12);

        assertThat(window).hasSize(12);
        assertThat(window.get(0)).isEqualTo(YearMonth.of(2025, 12));
        assertThat(window.get(11)).isEqualTo(YearMonth.of(2026, 11));
    }

    @DisplayName("1개월보다 짧거나 12개월보다 긴 기간은 거부한다.")
    @ParameterizedTest
    @ValueSource(ints = {0, -1, 13})
    void windowRejectsOutOfRange(int months) {
        assertThatThrownBy(() -> Surplus.windowBefore(YearMonth.of(2026, 12), months))
                .isInstanceOf(BaseException.class)
                .hasFieldOrPropertyWithValue("resultCode", ResultCode.SURPLUS_INVALID_MONTHS);
    }

    @DisplayName("수입과 지출을 달 수로 나눠 평균을 내고, 남는 돈은 그 둘의 차다.")
    @Test
    void averagesOverMonths() {
        Surplus surplus = Surplus.of(List.of(
                new MonthlyFlow(2026, 11, 3_000_000, 2_000_000),
                new MonthlyFlow(2026, 12, 3_300_000, 2_500_000),
                new MonthlyFlow(2027, 1, 3_000_000, 1_500_000)));

        assertThat(surplus.income()).isEqualTo(3_100_000);
        assertThat(surplus.expense()).isEqualTo(2_000_000);
        assertThat(surplus.average()).isEqualTo(1_100_000);
        assertThat(surplus.isEnough()).isTrue();
        assertThat(surplus.getMonths()).extracting(MonthlyFlow::surplus)
                .containsExactly(1_000_000L, 800_000L, 1_500_000L);
    }

    @DisplayName("기록이 없는 달은 나누는 수에서 빠지고, 달 목록에는 그대로 남는다.")
    @Test
    void emptyMonthDoesNotDilute() {
        Surplus surplus = Surplus.of(List.of(
                new MonthlyFlow(2026, 9, 0, 0),
                new MonthlyFlow(2026, 10, 0, 0),
                new MonthlyFlow(2026, 11, 3_000_000, 1_000_000)));

        assertThat(surplus.income()).isEqualTo(3_000_000);
        assertThat(surplus.expense()).isEqualTo(1_000_000);
        assertThat(surplus.average()).isEqualTo(2_000_000);
        assertThat(surplus.isEnough()).isTrue();
        assertThat(surplus.getMonths()).hasSize(3);
    }

    @DisplayName("수입이나 지출 한쪽만 있는 달도 기록이 있는 달로 센다.")
    @Test
    void oneSidedMonthCounts() {
        Surplus surplus = Surplus.of(List.of(
                new MonthlyFlow(2026, 10, 0, 400_000),
                new MonthlyFlow(2026, 11, 3_000_000, 0)));

        assertThat(surplus.income()).isEqualTo(1_500_000);
        assertThat(surplus.expense()).isEqualTo(200_000);
    }

    @DisplayName("지출만 있으면 남는 돈은 음수다.")
    @Test
    void expenseOnlyIsNegative() {
        Surplus surplus = Surplus.of(List.of(new MonthlyFlow(2026, 11, 0, 400_000)));

        assertThat(surplus.average()).isEqualTo(-400_000);
        assertThat(surplus.isEnough()).isTrue();
    }

    @DisplayName("나누어 떨어지지 않으면 원 단위로 반올림한다.")
    @Test
    void roundsToWon() {
        Surplus surplus = Surplus.of(List.of(
                new MonthlyFlow(2026, 9, 100, 0),
                new MonthlyFlow(2026, 10, 100, 0),
                new MonthlyFlow(2026, 11, 0, 1)));

        assertThat(surplus.income()).isEqualTo(67);
    }

    @DisplayName("거래가 하나도 없으면 전부 0 이고 판단할 만큼 쌓이지 않았다고 답한다.")
    @Test
    void emptyLedgerIsNotEnough() {
        Surplus surplus = Surplus.of(List.of(
                new MonthlyFlow(2026, 9, 0, 0),
                new MonthlyFlow(2026, 10, 0, 0),
                new MonthlyFlow(2026, 11, 0, 0)));

        assertThat(surplus.income()).isZero();
        assertThat(surplus.expense()).isZero();
        assertThat(surplus.average()).isZero();
        assertThat(surplus.isEnough()).isFalse();
    }
}

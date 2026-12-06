package com.moneyminder.global.util;

import static org.assertj.core.api.Assertions.assertThat;

import java.time.DayOfWeek;
import java.time.LocalDate;
import java.time.YearMonth;
import java.util.List;
import java.util.stream.Stream;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.Arguments;
import org.junit.jupiter.params.provider.MethodSource;

class TimeUtilsTest {

    static Stream<Arguments> boundaryMonths() {
        return Stream.of(
                Arguments.of("월요일에 시작하는 30일", YearMonth.of(2026, 6), 5),
                Arguments.of("일요일에 시작하는 28일", YearMonth.of(2026, 2), 5),
                Arguments.of("일요일에 시작하는 30일", YearMonth.of(2026, 11), 6),
                Arguments.of("월요일에 시작하는 28일", YearMonth.of(2027, 2), 4),
                Arguments.of("토요일에 시작해 여섯 주에 걸치는 31일", YearMonth.of(2026, 8), 6),
                Arguments.of("일요일에 시작해 여섯 주에 걸치는 31일", YearMonth.of(2027, 8), 6),
                Arguments.of("윤년 2월", YearMonth.of(2028, 2), 5));
    }

    @DisplayName("그 달의 모든 날이 정확히 한 주에만 들어간다.")
    @ParameterizedTest(name = "{0}")
    @MethodSource("boundaryMonths")
    void everyDayBelongsToExactlyOneWeek(String description, YearMonth yearMonth, int weekCount) {
        List<TimeUtils.Week> weeks = TimeUtils.getWeeksOfMonth(yearMonth.getYear(), yearMonth.getMonthValue());

        assertThat(weeks).hasSize(weekCount);
        for (int day = 1; day <= yearMonth.lengthOfMonth(); day++) {
            LocalDate date = yearMonth.atDay(day);

            assertThat(weeks.stream().filter(week -> week.contains(date))).as(date.toString()).hasSize(1);
        }
    }

    @DisplayName("주는 순서대로 이어지고, 첫 주와 마지막 주만 그 달 안으로 잘린다.")
    @ParameterizedTest(name = "{0}")
    @MethodSource("boundaryMonths")
    void weeksAreMondayBasedAndClippedToMonth(String description, YearMonth yearMonth, int weekCount) {
        List<TimeUtils.Week> weeks = TimeUtils.getWeeksOfMonth(yearMonth.getYear(), yearMonth.getMonthValue());

        assertThat(weeks.get(0).firstDay()).isEqualTo(yearMonth.atDay(1));
        assertThat(weeks.get(weeks.size() - 1).lastDay()).isEqualTo(yearMonth.atEndOfMonth());
        for (int index = 1; index < weeks.size(); index++) {
            assertThat(weeks.get(index).firstDay().getDayOfWeek()).isEqualTo(DayOfWeek.MONDAY);
            assertThat(weeks.get(index).firstDay()).isEqualTo(weeks.get(index - 1).lastDay().plusDays(1));
            assertThat(weeks.get(index - 1).lastDay().getDayOfWeek()).isEqualTo(DayOfWeek.SUNDAY);
        }
    }

    @DisplayName("일요일에 시작하는 달의 첫 주는 하루뿐이고, 30일은 마지막 주에 들어간다.")
    @Test
    void monthStartingOnSunday() {
        List<TimeUtils.Week> weeks = TimeUtils.getWeeksOfMonth(2026, 11);

        assertThat(weeks.get(0)).isEqualTo(new TimeUtils.Week(LocalDate.of(2026, 11, 1), LocalDate.of(2026, 11, 1)));
        assertThat(weeks.get(5)).isEqualTo(new TimeUtils.Week(LocalDate.of(2026, 11, 30), LocalDate.of(2026, 11, 30)));
    }
}

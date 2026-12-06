package com.moneyminder.global.util;

import java.time.DayOfWeek;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.time.YearMonth;
import java.time.format.DateTimeFormatter;
import java.time.temporal.TemporalAdjusters;
import java.util.ArrayList;
import java.util.List;

public class TimeUtils {

    /**
     * 해당 월의 주를 순서대로 반환합니다. 한 주는 월요일에 시작하고, 첫 주와 마지막 주는 그 달 안으로 잘립니다.
     *
     * @param year  년도
     * @param month 월
     */
    public static List<Week> getWeeksOfMonth(int year, int month) {
        YearMonth yearMonth = YearMonth.of(year, month);
        LocalDate lastDayOfMonth = yearMonth.atEndOfMonth();

        List<Week> weeks = new ArrayList<>();
        LocalDate firstDayOfWeek = yearMonth.atDay(1);

        while (!firstDayOfWeek.isAfter(lastDayOfMonth)) {
            LocalDate sunday = firstDayOfWeek.with(TemporalAdjusters.nextOrSame(DayOfWeek.SUNDAY));
            LocalDate lastDayOfWeek = sunday.isAfter(lastDayOfMonth) ? lastDayOfMonth : sunday;

            weeks.add(new Week(firstDayOfWeek, lastDayOfWeek));
            firstDayOfWeek = lastDayOfWeek.plusDays(1);
        }

        return weeks;
    }

    public record Week(LocalDate firstDay, LocalDate lastDay) {

        public boolean contains(LocalDate date) {
            return !date.isBefore(firstDay) && !date.isAfter(lastDay);
        }
    }

    /**
     * LocalDateTime을 format에 맞게 변환합니다.
     *
     * @param dateTime LocalDateTime
     * @param format   변환할 포맷
     */

    public static String format(LocalDateTime dateTime, String format) {
        DateTimeFormatter formatter = DateTimeFormatter.ofPattern(format);
        return dateTime.format(formatter);
    }

}

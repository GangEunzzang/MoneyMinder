package com.moneyminder.domain.invest.surplus.domain;

import com.moneyminder.global.exception.BaseException;
import com.moneyminder.global.exception.ResultCode;
import java.time.YearMonth;
import java.util.List;
import java.util.function.ToLongFunction;
import java.util.stream.IntStream;
import lombok.Getter;
import org.springframework.util.Assert;

@Getter
public class Surplus {

    public static final int MIN_MONTHS = 1;
    public static final int MAX_MONTHS = 12;

    private final List<MonthlyFlow> months;

    private Surplus(List<MonthlyFlow> months) {
        Assert.notEmpty(months, "months must not be empty");

        this.months = List.copyOf(months);
    }

    public static Surplus of(List<MonthlyFlow> months) {
        return new Surplus(months);
    }

    /** 이번 달은 아직 끝나지 않아 평균을 낮춘다. 지난달까지만 본다. */
    public static List<YearMonth> windowBefore(YearMonth current, int months) {
        if (months < MIN_MONTHS || months > MAX_MONTHS) {
            throw new BaseException(ResultCode.SURPLUS_INVALID_MONTHS);
        }

        return IntStream.iterate(months, back -> back >= 1, back -> back - 1)
                .mapToObj(current::minusMonths)
                .toList();
    }

    public long income() {
        return averageOf(MonthlyFlow::income);
    }

    public long expense() {
        return averageOf(MonthlyFlow::expense);
    }

    public long average() {
        return income() - expense();
    }

    public boolean isEnough() {
        return months.stream().anyMatch(MonthlyFlow::hasActivity);
    }

    /** 기록이 없는 달은 나누는 수에서 뺀다. 쓰기 시작한 지 얼마 안 된 사람의 평균이 빈 달만큼 깎이지 않는다. */
    private long averageOf(ToLongFunction<MonthlyFlow> amount) {
        long activeMonths = months.stream().filter(MonthlyFlow::hasActivity).count();
        if (activeMonths == 0) {
            return 0;
        }

        long total = months.stream().mapToLong(amount).sum();

        return Math.round((double) total / activeMonths);
    }
}

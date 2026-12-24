package com.moneyminder.domain.ledger.recurring.domain;

import com.moneyminder.global.exception.BaseException;
import com.moneyminder.global.exception.ResultCode;
import java.math.BigInteger;
import java.time.LocalDate;
import java.time.YearMonth;
import java.time.temporal.ChronoUnit;
import java.util.List;
import java.util.stream.Stream;
import lombok.Builder;
import lombok.Getter;
import org.springframework.util.Assert;

@Getter
public class Recurring {

    private static final int MAX_REMIND_BEFORE_DAYS = 14;
    private static final int MAX_REQUESTED_MONTHS = 12;

    private final Long id;
    private final Long userId;
    private String name;
    private BigInteger amount;
    private int cycleDay;
    private String categoryCode;
    private Long paymentMethodId;
    private boolean autoRecord;
    private int remindBeforeDays;
    private YearMonth lastRecordedMonth;
    private YearMonth recordFrom;

    @Builder
    private Recurring(Long id, Long userId, String name, BigInteger amount, int cycleDay, String categoryCode,
            Long paymentMethodId, boolean autoRecord, int remindBeforeDays, YearMonth lastRecordedMonth,
            YearMonth recordFrom) {
        Assert.notNull(userId, "userId must not be null");
        Assert.hasText(name, "name must not be empty");
        Assert.isTrue(amount != null && amount.signum() > 0, "amount must be positive");
        Assert.hasText(categoryCode, "categoryCode must not be empty");

        this.id = id;
        this.userId = userId;
        this.name = name;
        this.amount = amount;
        this.cycleDay = validateCycleDay(cycleDay);
        this.categoryCode = categoryCode;
        this.paymentMethodId = paymentMethodId;
        this.autoRecord = autoRecord;
        this.remindBeforeDays = validateRemindBeforeDays(remindBeforeDays);
        this.lastRecordedMonth = lastRecordedMonth;
        this.recordFrom = recordFrom;
    }

    public static Recurring create(Long userId, String name, BigInteger amount, int cycleDay, String categoryCode,
            Long paymentMethodId, boolean autoRecord, int remindBeforeDays) {
        return Recurring.builder()
                .userId(userId)
                .name(name)
                .amount(amount)
                .cycleDay(cycleDay)
                .categoryCode(categoryCode)
                .paymentMethodId(paymentMethodId)
                .autoRecord(autoRecord)
                .remindBeforeDays(remindBeforeDays)
                .build();
    }

    public void update(RecurringChange change, YearMonth requestedFrom, YearMonth thisMonth) {
        Assert.hasText(change.name(), "name must not be empty");
        Assert.isTrue(change.amount() != null && change.amount().signum() > 0, "amount must be positive");
        Assert.hasText(change.categoryCode(), "categoryCode must not be empty");

        if (!autoRecord && change.autoRecord()) {
            startRecording(requestedFrom, thisMonth);
        }

        this.name = change.name();
        this.amount = change.amount();
        this.cycleDay = validateCycleDay(change.cycleDay());
        this.categoryCode = change.categoryCode();
        this.paymentMethodId = change.paymentMethodId();
        this.autoRecord = change.autoRecord();
        this.remindBeforeDays = validateRemindBeforeDays(change.remindBeforeDays());
    }

    /**
     * 자동기록을 켠 달부터 기록한다. 꺼 두었던 달을 나중에 채우면 사용자가 적지 않기로 한 것이 생긴다.
     * 기기가 끊긴 채 켰으면 기기가 켠 달을 따르고, 터무니없이 앞선 달은 받지 않는다.
     */
    public void startRecording(YearMonth requested, YearMonth thisMonth) {
        YearMonth earliest = thisMonth.minusMonths(MAX_REQUESTED_MONTHS);

        if (requested == null || requested.isAfter(thisMonth)) {
            this.recordFrom = thisMonth;
            return;
        }

        this.recordFrom = requested.isBefore(earliest) ? earliest : requested;
    }

    /** 기기가 이 달까지 적었거나 사용자가 이미 적어 두었다. 앞으로만 옮긴다. */
    public void acceptRecordedMonth(YearMonth month, YearMonth thisMonth) {
        if (month == null || month.isAfter(thisMonth)
                || (lastRecordedMonth != null && !month.isAfter(lastRecordedMonth))) {
            return;
        }

        this.lastRecordedMonth = month;
    }

    public boolean isOwnedBy(Long userId) {
        return this.userId.equals(userId);
    }

    public void validateOwner(Long userId) {
        if (!isOwnedBy(userId)) {
            throw new BaseException(ResultCode.RECURRING_FORBIDDEN);
        }
    }

    /**
     * 31일로 걸어둔 항목은 2월에 결제일이 없다. 그런 달은 말일로 당긴다.
     */
    public LocalDate billingDateOf(YearMonth yearMonth) {
        return yearMonth.atDay(Math.min(cycleDay, yearMonth.lengthOfMonth()));
    }

    public LocalDate nextBillingDate(LocalDate today) {
        LocalDate thisMonth = billingDateOf(YearMonth.from(today));

        return thisMonth.isBefore(today) ? billingDateOf(YearMonth.from(today).plusMonths(1)) : thisMonth;
    }

    public long daysUntilBilling(LocalDate today) {
        return ChronoUnit.DAYS.between(today, nextBillingDate(today));
    }

    /**
     * 이번 달 결제가 이미 지났는지. 목록을 "곧 결제 / 이번 달 완료" 로 가르는 기준이다.
     */
    public boolean isSettledThisMonth(LocalDate today) {
        return billingDateOf(YearMonth.from(today)).isBefore(today);
    }

    /**
     * 자동기록 대상인지. lastRecordedMonth 로 멱등성을 지킨다 —
     * 배치가 하루에 열 번 돌아도 한 달에 한 번만 기록된다.
     */
    public boolean shouldAutoRecord(LocalDate today) {
        if (!autoRecord) {
            return false;
        }

        YearMonth thisMonth = YearMonth.from(today);
        if (thisMonth.equals(lastRecordedMonth)) {
            return false;
        }

        return !billingDateOf(thisMonth).isAfter(today);
    }

    /** 결제일이 지났는데 아직 기록하지 않은 달을 앞선 달부터. */
    public List<YearMonth> unrecordedMonths(LocalDate today) {
        if (!autoRecord) {
            return List.of();
        }

        YearMonth thisMonth = YearMonth.from(today);
        YearMonth first = recordFrom == null ? thisMonth : recordFrom;
        if (lastRecordedMonth != null && !lastRecordedMonth.isBefore(first)) {
            first = lastRecordedMonth.plusMonths(1);
        }

        return Stream.iterate(first, month -> !month.isAfter(thisMonth), month -> month.plusMonths(1))
                .filter(month -> !billingDateOf(month).isAfter(today))
                .toList();
    }

    /** 고정지출 번호와 달이 회차 하나다. 기기가 대신 적은 것도 같은 열쇠를 쓴다. */
    public String occurrenceKeyOf(YearMonth month) {
        return "r1." + id + "." + month;
    }

    public boolean dueForReminder(LocalDate today) {
        if (remindBeforeDays == 0) {
            return false;
        }

        long left = daysUntilBilling(today);

        return left > 0 && left <= remindBeforeDays;
    }

    public void markRecorded(YearMonth yearMonth) {
        this.lastRecordedMonth = yearMonth;
    }

    private int validateCycleDay(int cycleDay) {
        if (cycleDay < 1 || cycleDay > 31) {
            throw new BaseException(ResultCode.RECURRING_INVALID_CYCLE_DAY);
        }

        return cycleDay;
    }

    private int validateRemindBeforeDays(int remindBeforeDays) {
        if (remindBeforeDays < 0 || remindBeforeDays > MAX_REMIND_BEFORE_DAYS) {
            throw new BaseException(ResultCode.RECURRING_INVALID_REMIND_DAYS);
        }

        return remindBeforeDays;
    }
}

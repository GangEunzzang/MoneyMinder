package com.moneyminder.domain.sharing.budget.domain;

import com.moneyminder.global.exception.BaseException;
import com.moneyminder.global.exception.ResultCode;
import java.math.BigDecimal;
import java.math.BigInteger;
import java.math.RoundingMode;
import java.time.YearMonth;
import lombok.Builder;
import lombok.Getter;
import org.springframework.util.Assert;

@Getter
public class GroupBudget {

    private static final BigInteger HUNDRED = BigInteger.valueOf(100);
    private static final BigDecimal MAX_PERCENT = BigDecimal.valueOf(Integer.MAX_VALUE);

    private final Long id;
    private final Long groupId;
    private final YearMonth month;
    private BigInteger amount;

    @Builder
    private GroupBudget(Long id, Long groupId, YearMonth month, BigInteger amount) {
        Assert.notNull(groupId, "groupId must not be null");
        Assert.notNull(month, "month must not be null");
        requirePositive(amount);

        this.id = id;
        this.groupId = groupId;
        this.month = month;
        this.amount = amount;
    }

    public static GroupBudget set(Long groupId, YearMonth month, BigInteger amount) {
        return GroupBudget.builder()
                .groupId(groupId)
                .month(month)
                .amount(amount)
                .build();
    }

    public void changeAmount(BigInteger amount) {
        requirePositive(amount);

        this.amount = amount;
    }

    public BigInteger remainingAfter(BigInteger spent) {
        return amount.subtract(spent);
    }

    // 다 쓰기 전에 100% 로 보이지 않게 내림한다. 넘게 쓰면 100 을 넘는다
    public int percentUsedBy(BigInteger spent) {
        return new BigDecimal(spent.multiply(HUNDRED))
                .divide(new BigDecimal(amount), 0, RoundingMode.FLOOR)
                .min(MAX_PERCENT)
                .intValueExact();
    }

    private static void requirePositive(BigInteger amount) {
        if (amount == null || amount.signum() <= 0) {
            throw new BaseException(ResultCode.GROUP_BUDGET_INVALID_AMOUNT);
        }
    }
}

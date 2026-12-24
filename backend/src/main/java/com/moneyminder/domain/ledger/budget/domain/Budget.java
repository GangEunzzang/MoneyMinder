package com.moneyminder.domain.ledger.budget.domain;

import com.moneyminder.global.exception.BaseException;
import com.moneyminder.global.exception.ResultCode;
import java.math.BigInteger;
import lombok.Builder;
import lombok.Getter;
import org.springframework.util.Assert;

@Getter
public class Budget {

    private final Long id;
    private final Integer year;
    private final Integer month;
    private final Long userId;
    private final String categoryCode;
    private BigInteger amount;

    @Builder
    private Budget(Long id, Integer year, Integer month, BigInteger amount, Long userId, String categoryCode) {
        Assert.isTrue(year != null && year.toString().length() == 4, "year must be 4 digits");
        Assert.isTrue(month != null && month >= 1 && month <= 12, "month must be between 1 and 12");
        Assert.isTrue(amount != null && amount.signum() >= 0, "amount must not be negative");
        Assert.notNull(userId, "userId must not be null");

        this.id = id;
        this.year = year;
        this.month = month;
        this.amount = amount;
        this.userId = userId;
        this.categoryCode = categoryCode;
    }

    /**
     * 카테고리 없는 예산은 그 달 전체의 한도다. 카테고리별 예산의 합과 같을 필요는 없다 —
     * 일부만 나눠 두고 나머지는 총액으로 관리하는 쓰임이 있다.
     */
    public boolean isTotal() {
        return categoryCode == null;
    }

    public void changeAmount(BigInteger amount) {
        Assert.isTrue(amount != null && amount.signum() >= 0, "amount must not be negative");

        this.amount = amount;
    }

    public boolean isOwnedBy(Long userId) {
        return this.userId.equals(userId);
    }

    public void validateOwner(Long userId) {
        if (!isOwnedBy(userId)) {
            throw new BaseException(ResultCode.BUDGET_FORBIDDEN);
        }
    }
}

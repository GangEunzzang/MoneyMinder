package com.moneyminder.domain.accountbook.domain;

import com.moneyminder.domain.accountbook.domain.type.TransactionType;
import com.moneyminder.global.exception.BaseException;
import com.moneyminder.global.exception.ResultCode;
import java.math.BigInteger;
import java.time.LocalDate;
import lombok.Builder;
import lombok.Getter;
import org.springframework.util.Assert;

@Getter
public class AccountBook {

    private final Long accountId;
    private final String userEmail;
    private final boolean autoRecorded;
    private String categoryCode;
    private TransactionType transactionType;
    private BigInteger amount;
    private LocalDate transactionDate;
    private String memo;
    private Long paymentMethodId;
    private String merchant;

    @Builder
    private AccountBook(Long accountId, String categoryCode, TransactionType transactionType, String userEmail,
            BigInteger amount, LocalDate transactionDate, String memo, Long paymentMethodId, String merchant,
            boolean autoRecorded) {
        Assert.notNull(categoryCode, "categoryCode must not be null");
        Assert.notNull(transactionType, "transactionType must not be null");
        Assert.notNull(userEmail, "userEmail must not be null");
        Assert.notNull(amount, "amount must not be null");
        Assert.notNull(transactionDate, "transactionDate must not be null");

        this.accountId = accountId;
        this.categoryCode = categoryCode;
        this.transactionType = transactionType;
        this.userEmail = userEmail;
        this.amount = amount;
        this.transactionDate = transactionDate;
        this.memo = memo;
        this.paymentMethodId = paymentMethodId;
        this.merchant = merchant;
        this.autoRecorded = autoRecorded;
    }

    /**
     * 거래 유형은 카테고리를 옮길 때만 따라 바뀐다. 같은 카테고리의 유형이 나중에 달라져도 지난 거래는 그대로다.
     */
    public void update(String categoryCode, TransactionType transactionType, BigInteger amount,
            LocalDate transactionDate, String memo, Long paymentMethodId, String merchant) {
        Assert.notNull(categoryCode, "categoryCode must not be null");
        Assert.notNull(transactionType, "transactionType must not be null");
        Assert.notNull(amount, "amount must not be null");
        Assert.notNull(transactionDate, "transactionDate must not be null");

        if (!this.categoryCode.equals(categoryCode)) {
            this.transactionType = transactionType;
        }

        this.categoryCode = categoryCode;
        this.amount = amount;
        this.transactionDate = transactionDate;
        this.memo = memo;
        this.paymentMethodId = paymentMethodId;
        this.merchant = merchant;
    }

    /**
     * 고정지출이 자동으로 만든 거래. 내역에서 "자동기록"으로 구분해 보여준다.
     */
    public static AccountBook autoRecordOf(String userEmail, String categoryCode, TransactionType transactionType,
            BigInteger amount, LocalDate transactionDate, String merchant, Long paymentMethodId) {
        return AccountBook.builder()
                .userEmail(userEmail)
                .categoryCode(categoryCode)
                .transactionType(transactionType)
                .amount(amount)
                .transactionDate(transactionDate)
                .merchant(merchant)
                .paymentMethodId(paymentMethodId)
                .autoRecorded(true)
                .build();
    }

    public boolean isOwnedBy(String email) {
        return userEmail.equals(email);
    }

    /**
     * 남의 가계부를 건드리는 요청은 여기서 끊는다.
     */
    public void validateOwner(String email) {
        if (!isOwnedBy(email)) {
            throw new BaseException(ResultCode.ACCOUNT_BOOK_FORBIDDEN);
        }
    }

    public boolean isOn(LocalDate date) {
        return transactionDate.equals(date);
    }

    public boolean isBetween(LocalDate startDate, LocalDate endDate) {
        return !transactionDate.isBefore(startDate) && !transactionDate.isAfter(endDate);
    }
}

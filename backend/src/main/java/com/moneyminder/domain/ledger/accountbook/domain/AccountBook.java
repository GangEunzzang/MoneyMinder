package com.moneyminder.domain.ledger.accountbook.domain;

import com.moneyminder.domain.ledger.accountbook.domain.type.RecordSource;
import com.moneyminder.domain.ledger.accountbook.domain.type.TransactionType;
import com.moneyminder.global.exception.BaseException;
import com.moneyminder.global.exception.ResultCode;
import java.math.BigInteger;
import java.time.LocalDate;
import java.time.LocalDateTime;
import lombok.Builder;
import lombok.Getter;
import org.springframework.util.Assert;

@Getter
public class AccountBook {

    public static final int MAX_CAPTURE_KEY_LENGTH = 100;

    private final Long accountId;
    private final Long userId;
    private final boolean autoRecorded;
    private final RecordSource source;
    private final String captureKey;
    private final LocalDateTime occurredAt;
    private String categoryCode;
    private TransactionType transactionType;
    private BigInteger amount;
    private LocalDate transactionDate;
    private String memo;
    private Long paymentMethodId;
    private String merchant;
    private boolean needsReview;

    @Builder
    private AccountBook(Long accountId, String categoryCode, TransactionType transactionType, Long userId,
            BigInteger amount, LocalDate transactionDate, String memo, Long paymentMethodId, String merchant,
            boolean autoRecorded, RecordSource source, String captureKey, LocalDateTime occurredAt,
            boolean needsReview) {
        Assert.notNull(categoryCode, "categoryCode must not be null");
        Assert.notNull(transactionType, "transactionType must not be null");
        Assert.notNull(userId, "userId must not be null");
        Assert.isTrue(amount != null && amount.signum() > 0, "amount must be positive");
        Assert.notNull(transactionDate, "transactionDate must not be null");

        this.accountId = accountId;
        this.categoryCode = categoryCode;
        this.transactionType = transactionType;
        this.userId = userId;
        this.amount = amount;
        this.transactionDate = transactionDate;
        this.memo = memo;
        this.paymentMethodId = paymentMethodId;
        this.merchant = merchant;
        this.autoRecorded = autoRecorded;
        this.source = source == null ? RecordSource.MANUAL : source;
        this.captureKey = validateCaptureKey(captureKey);
        this.occurredAt = occurredAt;
        this.needsReview = needsReview;
    }

    /**
     * 거래 유형은 카테고리를 옮길 때만 따라 바뀐다. 같은 카테고리의 유형이 나중에 달라져도 지난 거래는 그대로다.
     */
    public void update(AccountBookChange change) {
        Assert.notNull(change.categoryCode(), "categoryCode must not be null");
        Assert.notNull(change.transactionType(), "transactionType must not be null");
        Assert.isTrue(change.amount() != null && change.amount().signum() > 0, "amount must be positive");
        Assert.notNull(change.transactionDate(), "transactionDate must not be null");

        if (!this.categoryCode.equals(change.categoryCode())) {
            this.transactionType = change.transactionType();
        }

        this.categoryCode = change.categoryCode();
        this.amount = change.amount();
        this.transactionDate = change.transactionDate();
        this.memo = change.memo();
        this.paymentMethodId = change.paymentMethodId();
        this.merchant = change.merchant();
    }

    /**
     * 고정지출이 자동으로 만든 거래. 내역에서 "자동기록"으로 구분해 보여준다.
     */
    public static AccountBook autoRecordOf(Long userId, String categoryCode, TransactionType transactionType,
            BigInteger amount, LocalDate transactionDate, String merchant, Long paymentMethodId, String occurrenceKey) {
        return AccountBook.builder()
                .userId(userId)
                .categoryCode(categoryCode)
                .transactionType(transactionType)
                .amount(amount)
                .transactionDate(transactionDate)
                .merchant(merchant)
                .paymentMethodId(paymentMethodId)
                .autoRecorded(true)
                .source(RecordSource.RECURRING)
                .captureKey(occurrenceKey)
                .build();
    }

    public void markReviewed() {
        this.needsReview = false;
    }

    public boolean isCaptured() {
        return source.isCaptured();
    }

    /** 승인 취소 알림은 원래 거래의 번호를 모른다. 가맹점과 결제수단은 알림에 있을 때만 견준다. */
    public boolean matchesCapture(BigInteger amount, String merchant, Long paymentMethodId) {
        return isCaptured()
                && this.amount.equals(amount)
                && (merchant == null || merchant.equals(this.merchant))
                && (paymentMethodId == null || paymentMethodId.equals(this.paymentMethodId));
    }

    private static String validateCaptureKey(String captureKey) {
        if (captureKey == null || captureKey.isBlank()) {
            return null;
        }

        if (captureKey.length() > MAX_CAPTURE_KEY_LENGTH) {
            throw new BaseException(ResultCode.INVALID_INPUT_VALUE);
        }

        return captureKey;
    }

    public boolean isOwnedBy(Long userId) {
        return this.userId.equals(userId);
    }

    /**
     * 남의 가계부를 건드리는 요청은 여기서 끊는다.
     */
    public void validateOwner(Long userId) {
        if (!isOwnedBy(userId)) {
            throw new BaseException(ResultCode.ACCOUNT_BOOK_FORBIDDEN);
        }
    }
}

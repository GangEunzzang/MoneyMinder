package com.moneyminder.domain.ledger.paymentmethod.domain;

import com.moneyminder.domain.ledger.paymentmethod.domain.type.PaymentKind;
import com.moneyminder.global.exception.BaseException;
import com.moneyminder.global.exception.ResultCode;
import lombok.Builder;
import lombok.Getter;
import org.springframework.util.Assert;
import org.springframework.util.StringUtils;

@Getter
public class PaymentMethod {

    public static final int MAX_CAPTURE_ALIAS_LENGTH = 50;

    private final Long id;
    private final Long userId;
    private final String clientKey;
    private String name;
    private PaymentKind kind;
    private String color;
    private Integer billingDay;
    private final int sortOrder;
    private String captureAlias;

    @Builder
    private PaymentMethod(Long id, Long userId, String name, PaymentKind kind, String color, Integer billingDay,
            int sortOrder, String captureAlias, String clientKey) {
        Assert.notNull(userId, "userId must not be null");
        Assert.hasText(name, "name must not be empty");
        Assert.notNull(kind, "kind must not be null");

        this.id = id;
        this.userId = userId;
        this.name = name;
        this.kind = kind;
        this.color = color;
        this.billingDay = validateBillingDay(kind, billingDay);
        this.sortOrder = sortOrder;
        this.captureAlias = normalizeAlias(captureAlias);
        this.clientKey = StringUtils.hasText(clientKey) ? clientKey : null;
    }

    public static PaymentMethod create(Long userId, String name, PaymentKind kind, String color,
            Integer billingDay, int sortOrder, String captureAlias, String clientKey) {
        return PaymentMethod.builder()
                .userId(userId)
                .name(name)
                .kind(kind)
                .color(color)
                .billingDay(billingDay)
                .sortOrder(sortOrder)
                .captureAlias(captureAlias)
                .clientKey(clientKey)
                .build();
    }

    public void update(PaymentMethodChange change) {
        Assert.hasText(change.name(), "name must not be empty");
        Assert.notNull(change.kind(), "kind must not be null");

        this.name = change.name();
        this.kind = change.kind();
        this.color = change.color();
        this.billingDay = validateBillingDay(change.kind(), change.billingDay());
    }

    /** 수정 요청에 값이 없으면 연결을 건드리지 않는다. 빈 문자열이 와야 끊는다. */
    public void changeCaptureAlias(String captureAlias) {
        if (captureAlias != null) {
            this.captureAlias = normalizeAlias(captureAlias);
        }
    }

    public boolean hasCaptureAlias() {
        return captureAlias != null;
    }

    private static String normalizeAlias(String captureAlias) {
        if (captureAlias == null || captureAlias.isBlank()) {
            return null;
        }

        String trimmed = captureAlias.trim();
        if (trimmed.length() > MAX_CAPTURE_ALIAS_LENGTH) {
            throw new BaseException(ResultCode.INVALID_INPUT_VALUE);
        }

        return trimmed;
    }

    public boolean isOwnedBy(Long userId) {
        return this.userId.equals(userId);
    }

    public void validateOwner(Long userId) {
        if (!isOwnedBy(userId)) {
            throw new BaseException(ResultCode.PAYMENT_METHOD_FORBIDDEN);
        }
    }

    /**
     * "이번 달 카드 사용액" 은 카드로 낸 것만 센다. 현금·계좌는 빠진다.
     */
    public boolean isCard() {
        return PaymentKind.CARD.equals(kind);
    }

    /**
     * 결제일이 있는 신용카드만 다음 결제일을 갖는다. 체크카드는 즉시 출금이라 없다.
     */
    public boolean hasBillingDay() {
        return billingDay != null;
    }

    /** 카드가 아닌 것으로 바꾸면 결제일은 따라가지 않는다. */
    public Integer billingDayFor(PaymentKind kind) {
        return PaymentKind.CARD.equals(kind) ? billingDay : null;
    }

    /**
     * 결제일은 신용카드에만 있다. 현금에 결제일을 붙이면 다음 결제일 계산이 말이 되지 않는다.
     */
    private Integer validateBillingDay(PaymentKind kind, Integer billingDay) {
        if (billingDay == null) {
            return null;
        }

        if (!PaymentKind.CARD.equals(kind)) {
            throw new BaseException(ResultCode.PAYMENT_METHOD_BILLING_DAY_NOT_ALLOWED);
        }

        if (billingDay < 1 || billingDay > 31) {
            throw new BaseException(ResultCode.PAYMENT_METHOD_INVALID_BILLING_DAY);
        }

        return billingDay;
    }
}

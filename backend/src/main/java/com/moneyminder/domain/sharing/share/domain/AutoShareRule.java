package com.moneyminder.domain.sharing.share.domain;

import lombok.Builder;
import lombok.Getter;
import org.springframework.util.Assert;

@Getter
public class AutoShareRule {

    private final Long id;
    private final Long paymentMethodId;
    private final Long userId;
    private Long groupId;

    @Builder
    private AutoShareRule(Long id, Long paymentMethodId, Long userId, Long groupId) {
        Assert.notNull(paymentMethodId, "paymentMethodId must not be null");
        Assert.notNull(userId, "userId must not be null");
        Assert.notNull(groupId, "groupId must not be null");

        this.id = id;
        this.paymentMethodId = paymentMethodId;
        this.userId = userId;
        this.groupId = groupId;
    }

    public static AutoShareRule turnOn(Long paymentMethodId, Long userId, Long groupId) {
        return AutoShareRule.builder()
                .paymentMethodId(paymentMethodId)
                .userId(userId)
                .groupId(groupId)
                .build();
    }

    public void changeGroup(Long groupId) {
        Assert.notNull(groupId, "groupId must not be null");

        this.groupId = groupId;
    }

    public boolean isOwnedBy(Long userId) {
        return this.userId.equals(userId);
    }
}

package com.moneyminder.domain.sharing.share.adapter.out.persistence.entity;

import com.moneyminder.domain.sharing.share.domain.AutoShareRule;
import com.moneyminder.global.base.BaseTimeEntity;
import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.Index;
import jakarta.persistence.Table;
import jakarta.persistence.UniqueConstraint;
import lombok.AccessLevel;
import lombok.Builder;
import lombok.Getter;
import lombok.NoArgsConstructor;
import org.hibernate.annotations.Comment;

@Getter
@NoArgsConstructor(access = AccessLevel.PROTECTED)
@Entity
@Table(name = "auto_share_rule", indexes = {
        @Index(name = "idx_auto_share_rule_group_user", columnList = "group_id, user_id")
}, uniqueConstraints = {
        @UniqueConstraint(name = "uk_auto_share_rule_payment_method", columnNames = {"payment_method_id"})
})
public class AutoShareRuleEntity extends BaseTimeEntity {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    @Comment("카드 자동 공유 규칙 고유 식별자")
    private Long id;

    @Column(nullable = false)
    @Comment("결제수단 식별자")
    private Long paymentMethodId;

    @Column(nullable = false)
    @Comment("공유 그룹 식별자")
    private Long groupId;

    @Column(nullable = false)
    @Comment("결제수단 주인 식별자")
    private Long userId;

    @Builder
    private AutoShareRuleEntity(Long id, Long paymentMethodId, Long groupId, Long userId) {
        this.id = id;
        this.paymentMethodId = paymentMethodId;
        this.groupId = groupId;
        this.userId = userId;
    }

    public static AutoShareRuleEntity from(AutoShareRule rule) {
        return AutoShareRuleEntity.builder()
                .id(rule.getId())
                .paymentMethodId(rule.getPaymentMethodId())
                .groupId(rule.getGroupId())
                .userId(rule.getUserId())
                .build();
    }

    public void update(AutoShareRule rule) {
        this.groupId = rule.getGroupId();
    }

    public AutoShareRule toDomain() {
        return AutoShareRule.builder()
                .id(id)
                .paymentMethodId(paymentMethodId)
                .groupId(groupId)
                .userId(userId)
                .build();
    }
}

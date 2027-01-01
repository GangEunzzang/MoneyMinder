package com.moneyminder.domain.ledger.paymentmethod.adapter.out.persistence.entity;

import com.moneyminder.domain.ledger.paymentmethod.domain.PaymentMethod;
import com.moneyminder.domain.ledger.paymentmethod.domain.type.PaymentKind;
import com.moneyminder.global.base.BaseTimeEntity;
import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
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
import org.hibernate.annotations.ColumnDefault;
import org.hibernate.annotations.Comment;
import org.hibernate.annotations.DynamicUpdate;
import org.hibernate.annotations.SQLDelete;
import org.hibernate.annotations.SQLRestriction;

@Getter
@NoArgsConstructor(access = AccessLevel.PROTECTED)
@SQLDelete(sql = "UPDATE payment_method SET is_deleted = TRUE, capture_alias = NULL WHERE id = ?")
@SQLRestriction("is_deleted = false")
@DynamicUpdate
@Entity
@Table(name = "payment_method", indexes = {
        @Index(name = "idx_payment_method_user_id", columnList = "user_id")
}, uniqueConstraints = {
        @UniqueConstraint(name = "uk_payment_method_user_alias", columnNames = {"user_id", "capture_alias"}),
        @UniqueConstraint(name = "uk_payment_method_user_client", columnNames = {"user_id", "client_key"})
})
public class PaymentMethodEntity extends BaseTimeEntity {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    @Comment("결제수단 고유 식별자")
    private Long id;

    @Column(nullable = false)
    @Comment("유저 식별자")
    private Long userId;

    @Column(nullable = false, length = 255)
    @Comment("결제수단 이름")
    private String name;

    @Enumerated(EnumType.STRING)
    @Column(nullable = false, length = 10)
    @Comment("결제수단 종류 (CARD, CASH, ACCOUNT)")
    private PaymentKind kind;

    @Column(length = 20)
    @Comment("팔레트 토큰 이름")
    private String color;

    @Comment("신용카드 결제일 (1~31). 카드가 아니면 없다")
    private Integer billingDay;

    @ColumnDefault("0")
    @Comment("목록 정렬 순서")
    private int sortOrder;

    @Column(length = 50)
    @Comment("결제 알림의 카드 표시 (예: 신한카드 1234). 끝 4자리까지만 담는다")
    private String captureAlias;

    @Column(length = 100)
    @Comment("중복 방지 키. 기기가 만든다. 지운 행에도 남아 다시 들어오는 것을 막는다")
    private String clientKey;

    @Comment("삭제 여부")
    @ColumnDefault("false")
    private Boolean isDeleted = Boolean.FALSE;

    @Builder
    private PaymentMethodEntity(Long id, Long userId, String name, PaymentKind kind, String color,
            Integer billingDay, int sortOrder, String captureAlias, String clientKey, boolean isDeleted) {
        this.id = id;
        this.userId = userId;
        this.name = name;
        this.kind = kind;
        this.color = color;
        this.billingDay = billingDay;
        this.sortOrder = sortOrder;
        this.captureAlias = captureAlias;
        this.clientKey = clientKey;
        this.isDeleted = isDeleted;
    }

    public static PaymentMethodEntity from(PaymentMethod paymentMethod) {
        return PaymentMethodEntity.builder()
                .id(paymentMethod.getId())
                .userId(paymentMethod.getUserId())
                .name(paymentMethod.getName())
                .kind(paymentMethod.getKind())
                .color(paymentMethod.getColor())
                .billingDay(paymentMethod.getBillingDay())
                .sortOrder(paymentMethod.getSortOrder())
                .captureAlias(paymentMethod.getCaptureAlias())
                .clientKey(paymentMethod.getClientKey())
                .build();
    }

    public PaymentMethod toDomain() {
        return PaymentMethod.builder()
                .id(id)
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
}

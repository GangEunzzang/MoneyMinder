package com.moneyminder.domain.ledger.accountbook.adapter.out.persistence.entity;

import com.moneyminder.domain.ledger.accountbook.adapter.out.persistence.converter.TransactionTypeConverter;
import com.moneyminder.domain.ledger.accountbook.domain.AccountBook;
import com.moneyminder.domain.ledger.accountbook.domain.type.RecordSource;
import com.moneyminder.domain.ledger.accountbook.domain.type.TransactionType;
import com.moneyminder.global.base.BaseTimeEntity;
import jakarta.persistence.Column;
import jakarta.persistence.Convert;
import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.Index;
import jakarta.persistence.Table;
import jakarta.persistence.UniqueConstraint;
import java.math.BigInteger;
import java.time.LocalDate;
import java.time.LocalDateTime;
import lombok.AccessLevel;
import lombok.Builder;
import lombok.Getter;
import lombok.NoArgsConstructor;
import org.hibernate.annotations.ColumnDefault;
import org.hibernate.annotations.Comment;
import org.hibernate.annotations.DynamicInsert;
import org.hibernate.annotations.DynamicUpdate;
import org.hibernate.annotations.SQLDelete;
import org.hibernate.annotations.SQLRestriction;

@Getter
@NoArgsConstructor(access = AccessLevel.PROTECTED)
@SQLDelete(sql = "UPDATE account_book SET is_deleted = TRUE WHERE id = ?")
@SQLRestriction("is_deleted = false")
@DynamicUpdate
@DynamicInsert
@Entity
@Table(name = "account_book", indexes = {
        @Index(name = "idx_accountbook_user_id", columnList = "user_id")
}, uniqueConstraints = {
        @UniqueConstraint(name = "uk_accountbook_user_capture", columnNames = {"user_id", "capture_key"})
})
public class AccountBookEntity extends BaseTimeEntity {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    @Comment("가계부 고유 식별자")
    private Long id;

    @Comment("카테고리 코드")
    private String categoryCode;

    @Convert(converter = TransactionTypeConverter.class)
    @Column(nullable = false, length = 10)
    @ColumnDefault("'999'")
    @Comment("거래 유형 (수입 또는 지출). 기록할 때의 카테고리 유형을 그대로 담는다")
    private TransactionType transactionType;

    @Column(nullable = false)
    @Comment("유저 식별자")
    private Long userId;

    @Comment("거래 금액")
    private BigInteger amount = BigInteger.ZERO;

    @Comment("거래 일시 (yyyy-MM-dd)")
    private LocalDate transactionDate;

    @Column(length = 1000)
    @Comment("메모")
    private String memo;

    @Comment("결제수단 식별자")
    private Long paymentMethodId;

    @Column(length = 1000)
    @Comment("상호")
    private String merchant;

    @Comment("고정지출에서 자동 기록된 건지")
    @ColumnDefault("false")
    private Boolean autoRecorded = Boolean.FALSE;

    @Enumerated(EnumType.STRING)
    @Column(nullable = false, length = 20)
    @ColumnDefault("'MANUAL'")
    @Comment("기록 출처 (MANUAL, RECURRING, NOTIFICATION, PASTE, SHORTCUT)")
    private RecordSource source = RecordSource.MANUAL;

    @Column(length = 100)
    @Comment("기록 중복 방지 키. 기기가 만든다. 지운 행에도 남아 다시 들어오는 것을 막는다")
    private String captureKey;

    @Comment("결제 시각. 알림에서 뽑은 값")
    private LocalDateTime occurredAt;

    @Column(nullable = false)
    @ColumnDefault("false")
    @Comment("사용자 확인 대기 여부")
    private Boolean needsReview = Boolean.FALSE;

    @Comment("삭제 여부")
    @ColumnDefault("false")
    private Boolean isDeleted = Boolean.FALSE;

    @Builder
    private AccountBookEntity(Long id, String categoryCode, TransactionType transactionType, Long userId,
            BigInteger amount, LocalDate transactionDate, String memo, Long paymentMethodId, String merchant,
            boolean autoRecorded, RecordSource source, String captureKey, LocalDateTime occurredAt,
            boolean needsReview, boolean isDeleted) {
        this.id = id;
        this.categoryCode = categoryCode;
        this.transactionType = transactionType;
        this.userId = userId;
        this.amount = amount;
        this.transactionDate = transactionDate;
        this.memo = memo;
        this.paymentMethodId = paymentMethodId;
        this.merchant = merchant;
        this.autoRecorded = autoRecorded;
        this.source = source;
        this.captureKey = captureKey;
        this.occurredAt = occurredAt;
        this.needsReview = needsReview;
        this.isDeleted = isDeleted;
    }

    public static AccountBookEntity from(AccountBook accountBook) {
        return AccountBookEntity.builder()
                .id(accountBook.getAccountId())
                .categoryCode(accountBook.getCategoryCode())
                .transactionType(accountBook.getTransactionType())
                .userId(accountBook.getUserId())
                .amount(accountBook.getAmount())
                .transactionDate(accountBook.getTransactionDate())
                .memo(accountBook.getMemo())
                .paymentMethodId(accountBook.getPaymentMethodId())
                .merchant(accountBook.getMerchant())
                .autoRecorded(accountBook.isAutoRecorded())
                .source(accountBook.getSource())
                .captureKey(accountBook.getCaptureKey())
                .occurredAt(accountBook.getOccurredAt())
                .needsReview(accountBook.isNeedsReview())
                .build();
    }

    public AccountBook toDomain() {
        return AccountBook.builder()
                .accountId(id)
                .categoryCode(categoryCode)
                .transactionType(transactionType)
                .userId(userId)
                .amount(amount)
                .transactionDate(transactionDate)
                .memo(memo)
                .paymentMethodId(paymentMethodId)
                .merchant(merchant)
                .autoRecorded(Boolean.TRUE.equals(autoRecorded))
                .source(source)
                .captureKey(captureKey)
                .occurredAt(occurredAt)
                .needsReview(Boolean.TRUE.equals(needsReview))
                .build();
    }
}

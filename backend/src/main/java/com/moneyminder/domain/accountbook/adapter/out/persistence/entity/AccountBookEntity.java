package com.moneyminder.domain.accountbook.adapter.out.persistence.entity;

import com.moneyminder.domain.accountbook.adapter.out.persistence.converter.TransactionTypeConverter;
import com.moneyminder.domain.accountbook.domain.AccountBook;
import com.moneyminder.domain.accountbook.domain.type.TransactionType;
import com.moneyminder.global.base.BaseTimeEntity;
import jakarta.persistence.Column;
import jakarta.persistence.Convert;
import jakarta.persistence.Entity;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.Index;
import jakarta.persistence.Table;
import java.math.BigInteger;
import java.time.LocalDate;
import lombok.AccessLevel;
import lombok.Builder;
import lombok.Getter;
import lombok.NoArgsConstructor;
import org.hibernate.annotations.ColumnDefault;
import org.hibernate.annotations.Comment;
import org.hibernate.annotations.DynamicInsert;
import org.hibernate.annotations.SQLDelete;
import org.hibernate.annotations.SQLRestriction;

@Getter
@NoArgsConstructor(access = AccessLevel.PROTECTED)
@SQLDelete(sql = "UPDATE account_book SET is_deleted = TRUE WHERE id = ?")
@SQLRestriction("is_deleted = false")
@DynamicInsert
@Entity
@Table(name = "account_book", indexes = {
        @Index(name = "idx_accountbook_user_email", columnList = "user_email")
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

    @Comment("유저 이메일")
    private String userEmail;

    @Comment("거래 금액")
    private BigInteger amount = BigInteger.ZERO;

    @Comment("거래 일시 (yyyy-MM-dd)")
    private LocalDate transactionDate;

    @Comment("메모")
    private String memo;

    @Comment("결제수단 식별자")
    private Long paymentMethodId;

    @Comment("상호")
    private String merchant;

    @Comment("고정지출에서 자동 기록된 건지")
    @ColumnDefault("false")
    private Boolean autoRecorded = Boolean.FALSE;

    @Comment("삭제 여부")
    @ColumnDefault("false")
    private Boolean isDeleted = Boolean.FALSE;

    @Builder
    private AccountBookEntity(Long id, String categoryCode, TransactionType transactionType, String userEmail,
            BigInteger amount, LocalDate transactionDate, String memo, Long paymentMethodId, String merchant,
            boolean autoRecorded, boolean isDeleted) {
        this.id = id;
        this.categoryCode = categoryCode;
        this.transactionType = transactionType;
        this.userEmail = userEmail;
        this.amount = amount;
        this.transactionDate = transactionDate;
        this.memo = memo;
        this.paymentMethodId = paymentMethodId;
        this.merchant = merchant;
        this.autoRecorded = autoRecorded;
        this.isDeleted = isDeleted;
    }

    public static AccountBookEntity from(AccountBook accountBook) {
        return AccountBookEntity.builder()
                .id(accountBook.getAccountId())
                .categoryCode(accountBook.getCategoryCode())
                .transactionType(accountBook.getTransactionType())
                .userEmail(accountBook.getUserEmail())
                .amount(accountBook.getAmount())
                .transactionDate(accountBook.getTransactionDate())
                .memo(accountBook.getMemo())
                .paymentMethodId(accountBook.getPaymentMethodId())
                .merchant(accountBook.getMerchant())
                .autoRecorded(accountBook.isAutoRecorded())
                .build();
    }

    public AccountBook toDomain() {
        return AccountBook.builder()
                .accountId(id)
                .categoryCode(categoryCode)
                .transactionType(transactionType)
                .userEmail(userEmail)
                .amount(amount)
                .transactionDate(transactionDate)
                .memo(memo)
                .paymentMethodId(paymentMethodId)
                .merchant(merchant)
                .autoRecorded(Boolean.TRUE.equals(autoRecorded))
                .build();
    }
}

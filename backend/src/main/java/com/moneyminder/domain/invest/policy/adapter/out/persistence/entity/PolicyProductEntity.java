package com.moneyminder.domain.invest.policy.adapter.out.persistence.entity;

import com.moneyminder.domain.invest.policy.domain.PolicyProduct;
import com.moneyminder.global.base.BaseTimeEntity;
import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.Table;
import jakarta.persistence.UniqueConstraint;
import java.math.BigDecimal;
import java.time.LocalDate;
import lombok.AccessLevel;
import lombok.Getter;
import lombok.NoArgsConstructor;
import org.hibernate.annotations.Comment;

@Getter
@NoArgsConstructor(access = AccessLevel.PROTECTED)
@Entity
@Table(name = "policy_product", uniqueConstraints = {
        @UniqueConstraint(name = "uk_policy_product_code", columnNames = "code")
})
public class PolicyProductEntity extends BaseTimeEntity {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    @Comment("정책 상품 고유 식별자")
    private Long id;

    @Column(nullable = false, length = 40)
    @Comment("상품 코드")
    private String code;

    @Column(nullable = false, length = 40)
    @Comment("상품 이름")
    private String name;

    @Column(nullable = false)
    @Comment("월 납입 한도 (원)")
    private long monthlyLimit;

    @Column(nullable = false)
    @Comment("가입 기간 (개월)")
    private int months;

    @Column(nullable = false)
    @Comment("가입 나이 하한")
    private int ageMin;

    @Column(nullable = false)
    @Comment("가입 나이 상한")
    private int ageMax;

    @Column(nullable = false)
    @Comment("가입할 수 있는 연 소득 상한 (원)")
    private long incomeMax;

    @Column(nullable = false)
    @Comment("일반형 기여금을 받는 연 소득 상한 (원)")
    private long generalIncomeMax;

    @Column(nullable = false)
    @Comment("우대형 기여금을 받는 연 소득 상한 (원)")
    private long preferredIncomeMax;

    @Column(nullable = false, precision = 5, scale = 4)
    @Comment("일반형 기여금 비율")
    private BigDecimal generalRate;

    @Column(nullable = false, precision = 5, scale = 4)
    @Comment("우대형 기여금 비율")
    private BigDecimal preferredRate;

    @Column(nullable = false)
    @Comment("지금 모집 중인지")
    private boolean recruiting;

    @Column(length = 100)
    @Comment("모집 회차 안내")
    private String roundNote;

    @Column(nullable = false)
    @Comment("내용을 확인한 날")
    private LocalDate asOf;

    @Column(nullable = false)
    @Comment("출처")
    private String source;

    public PolicyProduct toDomain() {
        return PolicyProduct.builder()
                .code(code)
                .name(name)
                .monthlyLimit(monthlyLimit)
                .months(months)
                .ageMin(ageMin)
                .ageMax(ageMax)
                .incomeMax(incomeMax)
                .generalIncomeMax(generalIncomeMax)
                .preferredIncomeMax(preferredIncomeMax)
                .generalRate(generalRate.doubleValue())
                .preferredRate(preferredRate.doubleValue())
                .recruiting(recruiting)
                .roundNote(roundNote)
                .asOf(asOf)
                .source(source)
                .build();
    }
}

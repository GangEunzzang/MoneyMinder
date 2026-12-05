package com.moneyminder.domain.investproduct.adapter.out.persistence.entity;

import com.moneyminder.domain.investproduct.adapter.out.persistence.converter.RiskGradeConverter;
import com.moneyminder.domain.investproduct.domain.InvestProduct;
import com.moneyminder.domain.investproduct.domain.type.CalcType;
import com.moneyminder.domain.investproduct.domain.type.DetailType;
import com.moneyminder.domain.investproduct.domain.type.ProductGroup;
import com.moneyminder.domain.investproduct.domain.type.RiskGrade;
import com.moneyminder.global.base.BaseTimeEntity;
import jakarta.persistence.Column;
import jakarta.persistence.Convert;
import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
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
@Table(name = "invest_product", uniqueConstraints = {
        @UniqueConstraint(name = "uk_invest_product_code", columnNames = "code")
})
public class InvestProductEntity extends BaseTimeEntity {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    @Comment("투자 상품 고유 식별자")
    private Long id;

    @Column(nullable = false, length = 40)
    @Comment("상품 코드")
    private String code;

    @Enumerated(EnumType.STRING)
    @Column(nullable = false, length = 10)
    @Comment("묶음 (SAFE, POLICY, TAX, MARKET)")
    private ProductGroup productGroup;

    @Column(nullable = false, length = 40)
    @Comment("상품 이름")
    private String name;

    @Column(nullable = false, length = 30)
    @Comment("아이콘 이름")
    private String icon;

    @Column(nullable = false)
    @Comment("한 줄 설명")
    private String summary;

    @Convert(converter = RiskGradeConverter.class)
    @Column(nullable = false, length = 10)
    @Comment("위험등급 (1~6, NONE, VARIES, UNGRADED)")
    private RiskGrade riskGrade;

    @Column(nullable = false, length = 60)
    @Comment("묶이는 기간 안내")
    private String lockText;

    @Enumerated(EnumType.STRING)
    @Column(nullable = false, length = 10)
    @Comment("상세 화면 종류 (GENERIC, POLICY)")
    private DetailType detailType;

    @Column(nullable = false)
    @Comment("출처")
    private String source;

    @Column(nullable = false)
    @Comment("내용을 확인한 날")
    private LocalDate asOf;

    @Enumerated(EnumType.STRING)
    @Column(nullable = false, length = 12)
    @Comment("계산기 종류 (NONE, ACCUMULATE, REFUND)")
    private CalcType calcType;

    @Column(precision = 6, scale = 4)
    @Comment("가정 수익률 하한 (연)")
    private BigDecimal rangeLow;

    @Column(precision = 6, scale = 4)
    @Comment("가정 수익률 상한 (연)")
    private BigDecimal rangeHigh;

    @Column(nullable = false)
    @Comment("목록 정렬 순서")
    private int sortOrder;

    public InvestProduct toDomain() {
        return InvestProduct.builder()
                .code(code)
                .group(productGroup)
                .name(name)
                .icon(icon)
                .summary(summary)
                .riskGrade(riskGrade)
                .lockText(lockText)
                .detailType(detailType)
                .source(source)
                .asOf(asOf)
                .calcType(calcType)
                .rangeLow(rangeLow == null ? null : rangeLow.doubleValue())
                .rangeHigh(rangeHigh == null ? null : rangeHigh.doubleValue())
                .build();
    }
}

package com.moneyminder.domain.invest.market.adapter.out.persistence.entity;

import com.moneyminder.domain.invest.market.domain.ReferenceRate;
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
@Table(name = "reference_rate", uniqueConstraints = {
        @UniqueConstraint(name = "uk_reference_rate_code", columnNames = "code")
})
public class ReferenceRateEntity extends BaseTimeEntity {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    @Comment("기준 금리 고유 식별자")
    private Long id;

    @Column(nullable = false, length = 30)
    @Comment("금리 코드")
    private String code;

    @Column(nullable = false, length = 40)
    @Comment("금리 이름")
    private String label;

    @Column(nullable = false, precision = 7, scale = 4)
    @Comment("금리 (연 %)")
    private BigDecimal rateValue;

    @Column(nullable = false)
    @Comment("금리 기준일")
    private LocalDate asOf;

    @Column(nullable = false)
    @Comment("정렬 순서")
    private int sortOrder;

    @Column(length = 255)
    @Comment("출처. 확인하지 못한 값은 비어 있다")
    private String source;

    public ReferenceRate toDomain() {
        return new ReferenceRate(code, label, rateValue.doubleValue(), asOf, source);
    }
}

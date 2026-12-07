package com.moneyminder.domain.invest.content.adapter.out.persistence.entity;

import com.moneyminder.domain.invest.content.domain.InvestParameter;
import com.moneyminder.domain.invest.content.domain.type.ParameterType;
import com.moneyminder.global.base.BaseTimeEntity;
import jakarta.persistence.Column;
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
@Table(name = "invest_parameter", uniqueConstraints = {
        @UniqueConstraint(name = "uk_invest_parameter_key", columnNames = "param_key")
})
public class InvestParameterEntity extends BaseTimeEntity {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    @Comment("계산 기준값 고유 식별자")
    private Long id;

    @Column(nullable = false, length = 80)
    @Comment("기준값 이름")
    private String paramKey;

    @Enumerated(EnumType.STRING)
    @Column(nullable = false, length = 10)
    @Comment("값 종류 (MONEY, RATE, NUMBER, TEXT)")
    private ParameterType valueType;

    @Column(precision = 20, scale = 6)
    @Comment("숫자 값. 비율은 0.165 처럼 적는다")
    private BigDecimal numberValue;

    @Column(length = 255)
    @Comment("글자 값")
    private String textValue;

    @Column(precision = 20, scale = 6)
    @Comment("허용 하한. 벗어나면 서버가 내려 주지 않는다")
    private BigDecimal minValue;

    @Column(precision = 20, scale = 6)
    @Comment("허용 상한. 벗어나면 서버가 내려 주지 않는다")
    private BigDecimal maxValue;

    @Column(length = 10)
    @Comment("단위")
    private String unit;

    @Column(nullable = false, length = 60)
    @Comment("무슨 값인지")
    private String label;

    @Column(nullable = false)
    @Comment("값을 확인한 날")
    private LocalDate asOf;

    @Column(length = 255)
    @Comment("출처. 확인하지 못한 값은 비어 있다")
    private String source;

    @Column(nullable = false)
    @Comment("정렬 순서")
    private int sortOrder;

    public InvestParameter toDomain() {
        return InvestParameter.builder()
                .key(paramKey)
                .type(valueType)
                .number(numberValue)
                .text(textValue)
                .min(minValue)
                .max(maxValue)
                .unit(unit)
                .label(label)
                .asOf(asOf)
                .source(source)
                .build();
    }
}

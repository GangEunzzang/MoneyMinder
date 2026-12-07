package com.moneyminder.domain.invest.product.adapter.out.persistence.entity;

import com.moneyminder.domain.invest.product.domain.ProductFact;
import com.moneyminder.global.base.BaseTimeEntity;
import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.Index;
import jakarta.persistence.Table;
import lombok.AccessLevel;
import lombok.Getter;
import lombok.NoArgsConstructor;
import org.hibernate.annotations.Comment;

@Getter
@NoArgsConstructor(access = AccessLevel.PROTECTED)
@Entity
@Table(name = "invest_product_fact", indexes = {
        @Index(name = "idx_invest_product_fact_code", columnList = "product_code")
})
public class InvestProductFactEntity extends BaseTimeEntity {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    @Comment("상품 사실 고유 식별자")
    private Long id;

    @Column(nullable = false, length = 40)
    @Comment("상품 코드")
    private String productCode;

    @Column(nullable = false, length = 40)
    @Comment("항목 이름")
    private String label;

    @Column(nullable = false, length = 100)
    @Comment("항목 값")
    private String factValue;

    @Column(nullable = false)
    @Comment("정렬 순서")
    private int sortOrder;

    public ProductFact toDomain() {
        return new ProductFact(label, factValue);
    }
}

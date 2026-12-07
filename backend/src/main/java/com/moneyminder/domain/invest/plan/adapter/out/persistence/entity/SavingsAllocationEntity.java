package com.moneyminder.domain.invest.plan.adapter.out.persistence.entity;

import com.moneyminder.domain.invest.plan.domain.SavingsAllocation;
import com.moneyminder.global.base.BaseTimeEntity;
import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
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
@Table(name = "savings_allocation", uniqueConstraints = {
        @UniqueConstraint(name = "uk_savings_allocation_plan_product", columnNames = {"plan_id", "product_code"})
})
public class SavingsAllocationEntity extends BaseTimeEntity {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    @Comment("저축 배분 고유 식별자")
    private Long id;

    @Column(nullable = false)
    @Comment("저축 계획 식별자")
    private Long planId;

    @Column(nullable = false, length = 40)
    @Comment("상품 코드")
    private String productCode;

    @Column(nullable = false, length = 40)
    @Comment("화면에 보일 이름")
    private String label;

    @Column(nullable = false)
    @Comment("매달 넣는 돈 (원)")
    private long amount;

    @Column(nullable = false)
    @Comment("사용자가 정한 순서")
    private int sortOrder;

    @Builder
    private SavingsAllocationEntity(Long id, Long planId, String productCode, String label, long amount,
            int sortOrder) {
        this.id = id;
        this.planId = planId;
        this.productCode = productCode;
        this.label = label;
        this.amount = amount;
        this.sortOrder = sortOrder;
    }

    public static SavingsAllocationEntity of(Long planId, SavingsAllocation allocation, int sortOrder) {
        return SavingsAllocationEntity.builder()
                .planId(planId)
                .productCode(allocation.productCode())
                .label(allocation.label())
                .amount(allocation.amount())
                .sortOrder(sortOrder)
                .build();
    }

    public SavingsAllocation toDomain() {
        return new SavingsAllocation(productCode, label, amount);
    }
}

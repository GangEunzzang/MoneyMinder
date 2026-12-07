package com.moneyminder.domain.ledger.budget.adapter.out.persistence.entity;

import com.moneyminder.domain.ledger.budget.domain.Budget;
import com.moneyminder.global.base.BaseTimeEntity;
import jakarta.persistence.*;
import java.math.BigInteger;
import lombok.AccessLevel;
import lombok.Builder;
import lombok.Getter;
import lombok.NoArgsConstructor;
import org.hibernate.annotations.Comment;

@Getter
@NoArgsConstructor(access = AccessLevel.PROTECTED)
@Entity
@Table(name = "budget", indexes = {
        @Index(name = "idx_budget_user_id", columnList = "user_id")
}, uniqueConstraints = {
        @UniqueConstraint(name = "uk_budget_user_month_category",
                columnNames = {"user_id", "budget_year", "budget_month", "category_key"})
})
public class BudgetEntity extends BaseTimeEntity {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    @Comment("예산 고유 식별자")
    private Long id;

    @Comment("예산 연도)")
    @Column(nullable = false, length = 4)
    private Integer budgetYear;

    @Comment("예산 월")
    @Column(nullable = false, length = 2)
    private Integer budgetMonth;

    @Comment("예산 금액")
    private BigInteger amount = BigInteger.ZERO;

    @Comment("카테고리 코드")
    private String categoryCode;

    @Column(nullable = false)
    @Comment("유저 식별자")
    private Long userId;

    @Comment("유니크 제약용 카테고리 키. 유니크 인덱스는 NULL 끼리를 다르게 봐서, 총액 예산(카테고리 없음)은 빈 문자열로 접는다")
    @Column(insertable = false, updatable = false,
            columnDefinition = "varchar(255) generated always as (coalesce(category_code, ''))")
    private String categoryKey;

    @Builder
    private BudgetEntity(Long id, Integer budgetYear, Integer budgetMonth, BigInteger amount, String categoryCode, Long userId) {
        this.id = id;
        this.budgetYear = budgetYear;
        this.budgetMonth = budgetMonth;
        this.amount = amount;
        this.categoryCode = categoryCode;
        this.userId = userId;
    }

    public static BudgetEntity from(Budget budget) {
        return BudgetEntity.builder()
                .id(budget.getId())
                .budgetYear(budget.getYear())
                .budgetMonth(budget.getMonth())
                .amount(budget.getAmount())
                .userId(budget.getUserId())
                .categoryCode(budget.getCategoryCode())
                .build();
    }

    public Budget toDomain() {
        return Budget.builder()
                .id(id)
                .year(budgetYear)
                .month(budgetMonth)
                .amount(amount)
                .userId(userId)
                .categoryCode(categoryCode)
                .build();
    }
}

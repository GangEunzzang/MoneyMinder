package com.moneyminder.domain.sharing.budget.adapter.out.persistence.entity;

import com.moneyminder.domain.sharing.budget.domain.GroupBudget;
import com.moneyminder.global.base.BaseTimeEntity;
import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.Table;
import jakarta.persistence.UniqueConstraint;
import java.math.BigInteger;
import java.time.YearMonth;
import lombok.AccessLevel;
import lombok.Builder;
import lombok.Getter;
import lombok.NoArgsConstructor;
import org.hibernate.annotations.Comment;

@Getter
@NoArgsConstructor(access = AccessLevel.PROTECTED)
@Entity
@Table(name = "share_group_budget", uniqueConstraints = {
        @UniqueConstraint(name = "uk_share_group_budget_group_month",
                columnNames = {"group_id", "budget_year", "budget_month"})
})
public class GroupBudgetEntity extends BaseTimeEntity {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    @Comment("그룹 예산 고유 식별자")
    private Long id;

    @Column(nullable = false)
    @Comment("공유 그룹 식별자")
    private Long groupId;

    @Column(nullable = false)
    @Comment("예산 연도")
    private Integer budgetYear;

    @Column(nullable = false)
    @Comment("예산 월")
    private Integer budgetMonth;

    @Column(nullable = false)
    @Comment("그 달 총예산 (원)")
    private BigInteger amount;

    @Builder
    private GroupBudgetEntity(Long id, Long groupId, Integer budgetYear, Integer budgetMonth, BigInteger amount) {
        this.id = id;
        this.groupId = groupId;
        this.budgetYear = budgetYear;
        this.budgetMonth = budgetMonth;
        this.amount = amount;
    }

    public static GroupBudgetEntity from(GroupBudget budget) {
        return GroupBudgetEntity.builder()
                .id(budget.getId())
                .groupId(budget.getGroupId())
                .budgetYear(budget.getMonth().getYear())
                .budgetMonth(budget.getMonth().getMonthValue())
                .amount(budget.getAmount())
                .build();
    }

    public void update(GroupBudget budget) {
        this.amount = budget.getAmount();
    }

    public GroupBudget toDomain() {
        return GroupBudget.builder()
                .id(id)
                .groupId(groupId)
                .month(YearMonth.of(budgetYear, budgetMonth))
                .amount(amount)
                .build();
    }
}

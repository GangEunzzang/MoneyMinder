package com.moneyminder.domain.invest.plan.adapter.out.persistence.entity;

import com.moneyminder.domain.invest.plan.domain.SavingsAllocation;
import com.moneyminder.domain.invest.plan.domain.SavingsPlan;
import com.moneyminder.domain.invest.plan.domain.type.PortfolioType;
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
import java.util.List;
import lombok.AccessLevel;
import lombok.Builder;
import lombok.Getter;
import lombok.NoArgsConstructor;
import org.hibernate.annotations.Comment;

@Getter
@NoArgsConstructor(access = AccessLevel.PROTECTED)
@Entity
@Table(name = "savings_plan", uniqueConstraints = {
        @UniqueConstraint(name = "uk_savings_plan_user_id", columnNames = "user_id")
})
public class SavingsPlanEntity extends BaseTimeEntity {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    @Comment("저축 계획 고유 식별자")
    private Long id;

    @Column(nullable = false)
    @Comment("유저 식별자")
    private Long userId;

    @Column(nullable = false)
    @Comment("비상금 목표 (생활비 몇 달치)")
    private int emergencyMonths;

    @Column(nullable = false)
    @Comment("모아 둔 비상금 (원)")
    private long emergencySaved;

    @Enumerated(EnumType.STRING)
    @Column(nullable = false, length = 10)
    @Comment("배분 성향 (STABLE, BALANCED, GROWTH)")
    private PortfolioType portfolioType;

    @Column(nullable = false)
    @Comment("그 해 연금 계좌에 넣은 돈 (원)")
    private long pensionPaid;

    @Column(nullable = false)
    @Comment("연금 납입액이 속한 해")
    private int pensionYear;

    @Builder
    private SavingsPlanEntity(Long id, Long userId, int emergencyMonths, long emergencySaved,
            PortfolioType portfolioType, long pensionPaid, int pensionYear) {
        this.id = id;
        this.userId = userId;
        this.emergencyMonths = emergencyMonths;
        this.emergencySaved = emergencySaved;
        this.portfolioType = portfolioType;
        this.pensionPaid = pensionPaid;
        this.pensionYear = pensionYear;
    }

    public static SavingsPlanEntity from(SavingsPlan plan) {
        return SavingsPlanEntity.builder()
                .id(plan.getId())
                .userId(plan.getUserId())
                .emergencyMonths(plan.getEmergencyMonths())
                .emergencySaved(plan.getEmergencySaved())
                .portfolioType(plan.getPortfolioType())
                .pensionPaid(plan.getPensionPaid())
                .pensionYear(plan.getPensionYear())
                .build();
    }

    public SavingsPlan toDomain(List<SavingsAllocation> allocations) {
        return SavingsPlan.builder()
                .id(id)
                .userId(userId)
                .emergencyMonths(emergencyMonths)
                .emergencySaved(emergencySaved)
                .portfolioType(portfolioType)
                .pensionPaid(pensionPaid)
                .pensionYear(pensionYear)
                .allocations(allocations)
                .build();
    }
}

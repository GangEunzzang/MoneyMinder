package com.moneyminder.domain.invest.profile.adapter.out.persistence.entity;

import com.moneyminder.domain.invest.profile.domain.InvestProfile;
import com.moneyminder.domain.invest.profile.domain.type.WorkType;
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
import lombok.AccessLevel;
import lombok.Builder;
import lombok.Getter;
import lombok.NoArgsConstructor;
import org.hibernate.annotations.Comment;

@Getter
@NoArgsConstructor(access = AccessLevel.PROTECTED)
@Entity
@Table(name = "invest_profile", uniqueConstraints = {
        @UniqueConstraint(name = "uk_invest_profile_user_id", columnNames = "user_id")
})
public class InvestProfileEntity extends BaseTimeEntity {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    @Comment("투자 프로필 고유 식별자")
    private Long id;

    @Column(nullable = false)
    @Comment("유저 식별자")
    private Long userId;

    @Column(nullable = false)
    @Comment("태어난 해")
    private int birthYear;

    @Column(nullable = false)
    @Comment("연 소득 (원)")
    private long annualSalary;

    @Enumerated(EnumType.STRING)
    @Column(nullable = false, length = 10)
    @Comment("일하는 형태 (EMPLOYEE, SME, SELF, NONE)")
    private WorkType workType;

    @Column(nullable = false)
    @Comment("무주택 여부")
    private boolean homeless;

    @Builder
    private InvestProfileEntity(Long id, Long userId, int birthYear, long annualSalary, WorkType workType,
            boolean homeless) {
        this.id = id;
        this.userId = userId;
        this.birthYear = birthYear;
        this.annualSalary = annualSalary;
        this.workType = workType;
        this.homeless = homeless;
    }

    public static InvestProfileEntity from(InvestProfile profile) {
        return InvestProfileEntity.builder()
                .id(profile.getId())
                .userId(profile.getUserId())
                .birthYear(profile.getBirthYear())
                .annualSalary(profile.getAnnualSalary())
                .workType(profile.getWorkType())
                .homeless(profile.isHomeless())
                .build();
    }

    public InvestProfile toDomain() {
        return InvestProfile.builder()
                .id(id)
                .userId(userId)
                .birthYear(birthYear)
                .annualSalary(annualSalary)
                .workType(workType)
                .homeless(homeless)
                .build();
    }
}

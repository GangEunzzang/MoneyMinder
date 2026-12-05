package com.moneyminder.domain.policyproduct.domain;

import com.moneyminder.domain.policyproduct.domain.type.ConditionKey;
import com.moneyminder.domain.policyproduct.domain.type.ContributionType;
import com.moneyminder.domain.policyproduct.domain.type.Verdict;
import java.time.LocalDate;
import java.util.List;
import lombok.Builder;
import lombok.Getter;
import org.springframework.util.Assert;

@Getter
public class PolicyProduct {

    private final String code;
    private final String name;
    private final long monthlyLimit;
    private final int months;
    private final int ageMin;
    private final int ageMax;
    private final long incomeMax;
    private final long generalIncomeMax;
    private final long preferredIncomeMax;
    private final double generalRate;
    private final double preferredRate;
    private final boolean recruiting;
    private final String roundNote;
    private final LocalDate asOf;
    private final String source;

    @Builder
    private PolicyProduct(String code, String name, long monthlyLimit, int months, int ageMin, int ageMax,
            long incomeMax, long generalIncomeMax, long preferredIncomeMax, double generalRate,
            double preferredRate, boolean recruiting, String roundNote, LocalDate asOf, String source) {
        Assert.hasText(code, "code must not be empty");
        Assert.hasText(name, "name must not be empty");
        Assert.isTrue(ageMin <= ageMax, "ageMin must not be greater than ageMax");
        Assert.notNull(asOf, "asOf must not be null");

        this.code = code;
        this.name = name;
        this.monthlyLimit = monthlyLimit;
        this.months = months;
        this.ageMin = ageMin;
        this.ageMax = ageMax;
        this.incomeMax = incomeMax;
        this.generalIncomeMax = generalIncomeMax;
        this.preferredIncomeMax = preferredIncomeMax;
        this.generalRate = generalRate;
        this.preferredRate = preferredRate;
        this.recruiting = recruiting;
        this.roundNote = roundNote;
        this.asOf = asOf;
        this.source = source;
    }

    /** 가구 소득은 프로필에 없어 판정하지 못한다. 사용자가 직접 확인할 조건으로 남긴다. */
    public Eligibility judge(ApplicantProfile profile, int currentYear) {
        if (profile == null) {
            return new Eligibility(false,
                    conditionsOf(Verdict.NEED_INPUT, Verdict.NEED_INPUT),
                    ContributionType.UNKNOWN,
                    generalRate);
        }

        int age = profile.age(currentYear);
        boolean ageMet = age >= ageMin && age <= ageMax;
        boolean incomeMet = profile.annualSalary() <= incomeMax;
        ContributionType contributionType = contributionTypeOf(profile, ageMet && incomeMet);

        return new Eligibility(true,
                conditionsOf(Verdict.of(ageMet), Verdict.of(incomeMet)),
                contributionType,
                rateOf(contributionType));
    }

    private ContributionType contributionTypeOf(ApplicantProfile profile, boolean eligible) {
        if (!eligible) {
            return ContributionType.INELIGIBLE;
        }

        if (profile.smeWorker() && profile.annualSalary() <= preferredIncomeMax) {
            return ContributionType.PREFERRED;
        }

        if (profile.annualSalary() <= generalIncomeMax) {
            return ContributionType.GENERAL;
        }

        return ContributionType.NONE;
    }

    private double rateOf(ContributionType contributionType) {
        return switch (contributionType) {
            case PREFERRED -> preferredRate;
            case GENERAL -> generalRate;
            default -> 0;
        };
    }

    private List<EligibilityCondition> conditionsOf(Verdict age, Verdict income) {
        return List.of(
                new EligibilityCondition(ConditionKey.AGE, age),
                new EligibilityCondition(ConditionKey.INCOME, income),
                new EligibilityCondition(ConditionKey.HOUSEHOLD, Verdict.SELF_CHECK));
    }
}

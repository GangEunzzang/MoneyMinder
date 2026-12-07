package com.moneyminder.domain.invest.policy.application.port.in.dto.response;

import com.moneyminder.domain.invest.policy.domain.Eligibility;
import com.moneyminder.domain.invest.policy.domain.EligibilityCondition;
import com.moneyminder.domain.invest.policy.domain.PolicyProduct;
import java.time.LocalDate;
import java.util.List;
import lombok.Builder;

@Builder
public record PolicyEligibilityRes(
        String code,
        String name,
        long monthlyLimit,
        int months,
        boolean recruiting,
        String roundNote,
        LocalDate asOf,
        String source,
        boolean profileEntered,
        List<Condition> conditions,
        String contributionType,
        double contributionRate,
        double generalRate,
        double preferredRate,
        int ageMin,
        int ageMax,
        long incomeMax,
        long generalIncomeMax,
        long preferredIncomeMax
) {

    @Builder
    public record Condition(
            String key,
            String verdict
    ) {

        public static Condition from(EligibilityCondition condition) {
            return Condition.builder()
                    .key(condition.key().name())
                    .verdict(condition.verdict().name())
                    .build();
        }
    }

    public static PolicyEligibilityRes from(PolicyProduct product, Eligibility eligibility) {
        return PolicyEligibilityRes.builder()
                .code(product.getCode())
                .name(product.getName())
                .monthlyLimit(product.getMonthlyLimit())
                .months(product.getMonths())
                .recruiting(product.isRecruiting())
                .roundNote(product.getRoundNote())
                .asOf(product.getAsOf())
                .source(product.getSource())
                .profileEntered(eligibility.profileEntered())
                .conditions(eligibility.conditions().stream().map(Condition::from).toList())
                .contributionType(eligibility.contributionType().name())
                .contributionRate(eligibility.contributionRate())
                .generalRate(product.getGeneralRate())
                .preferredRate(product.getPreferredRate())
                .ageMin(product.getAgeMin())
                .ageMax(product.getAgeMax())
                .incomeMax(product.getIncomeMax())
                .generalIncomeMax(product.getGeneralIncomeMax())
                .preferredIncomeMax(product.getPreferredIncomeMax())
                .build();
    }
}

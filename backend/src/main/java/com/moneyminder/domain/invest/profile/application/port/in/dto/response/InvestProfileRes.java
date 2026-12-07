package com.moneyminder.domain.invest.profile.application.port.in.dto.response;

import com.moneyminder.domain.invest.profile.domain.InvestProfile;
import lombok.Builder;

@Builder
public record InvestProfileRes(
        int birthYear,
        long annualSalary,
        String workType,
        boolean homeless,
        int age
) {

    public static InvestProfileRes from(InvestProfile profile, int currentYear) {
        return InvestProfileRes.builder()
                .birthYear(profile.getBirthYear())
                .annualSalary(profile.getAnnualSalary())
                .workType(profile.getWorkType().name())
                .homeless(profile.isHomeless())
                .age(profile.age(currentYear))
                .build();
    }
}

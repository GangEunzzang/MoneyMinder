package com.moneyminder.domain.invest.profile.application.port.in.dto.response;

import com.moneyminder.domain.invest.profile.domain.InvestProfile;

public record InvestProfileServiceRes(
        int birthYear,
        long annualSalary,
        String workType,
        boolean homeless,
        int age
) {

    public static InvestProfileServiceRes fromDomain(InvestProfile profile, int currentYear) {
        return new InvestProfileServiceRes(
                profile.getBirthYear(),
                profile.getAnnualSalary(),
                profile.getWorkType().name(),
                profile.isHomeless(),
                profile.age(currentYear));
    }
}

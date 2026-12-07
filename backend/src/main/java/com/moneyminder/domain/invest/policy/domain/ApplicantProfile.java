package com.moneyminder.domain.invest.policy.domain;

public record ApplicantProfile(
        int birthYear,
        long annualSalary,
        boolean smeWorker
) {

    public int age(int currentYear) {
        return currentYear - birthYear;
    }
}

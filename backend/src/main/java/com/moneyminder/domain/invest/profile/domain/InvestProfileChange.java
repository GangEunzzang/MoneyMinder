package com.moneyminder.domain.invest.profile.domain;

import com.moneyminder.domain.invest.profile.domain.type.WorkType;
import lombok.Builder;

@Builder
public record InvestProfileChange(
        int birthYear,
        long annualSalary,
        WorkType workType,
        boolean homeless
) {

}

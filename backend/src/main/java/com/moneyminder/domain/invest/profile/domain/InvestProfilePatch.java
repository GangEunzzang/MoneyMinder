package com.moneyminder.domain.invest.profile.domain;

import com.moneyminder.domain.invest.profile.domain.type.WorkType;
import lombok.Builder;

/** null 은 그대로 두라는 뜻이다. */
@Builder
public record InvestProfilePatch(
        Integer birthYear,
        Long annualSalary,
        WorkType workType,
        Boolean homeless
) {

    public boolean isComplete() {
        return birthYear != null && annualSalary != null && workType != null && homeless != null;
    }
}

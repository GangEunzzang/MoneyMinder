package com.moneyminder.domain.invest.profile.application.port.in.dto.request;

import com.moneyminder.domain.invest.profile.domain.InvestProfilePatch;
import com.moneyminder.domain.invest.profile.domain.type.WorkType;
import lombok.Builder;

@Builder
public record InvestProfileServicePatchReq(
        Long userId,
        Integer birthYear,
        Long annualSalary,
        WorkType workType,
        Boolean homeless
) {

    public InvestProfilePatch toPatch() {
        return InvestProfilePatch.builder()
                .birthYear(birthYear)
                .annualSalary(annualSalary)
                .workType(workType)
                .homeless(homeless)
                .build();
    }
}

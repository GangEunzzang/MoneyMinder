package com.moneyminder.domain.invest.profile.adapter.in.web.dto;

import com.moneyminder.domain.invest.profile.application.port.in.dto.request.InvestProfileServicePatchReq;
import com.moneyminder.domain.invest.profile.domain.type.WorkType;
import jakarta.validation.constraints.Pattern;
import lombok.Builder;

@Builder
public record InvestProfilePatchReq(
        Integer birthYear,

        Long annualSalary,

        @Pattern(regexp = "EMPLOYEE|SME|SELF|NONE", message = "workType must be one of EMPLOYEE, SME, SELF, NONE")
        String workType,

        Boolean homeless
) {

    public InvestProfileServicePatchReq toService(Long userId) {
        return InvestProfileServicePatchReq.builder()
                .userId(userId)
                .birthYear(birthYear)
                .annualSalary(annualSalary)
                .workType(workType == null ? null : WorkType.valueOf(workType))
                .homeless(homeless)
                .build();
    }
}

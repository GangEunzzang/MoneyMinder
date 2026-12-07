package com.moneyminder.domain.invest.profile.adapter.in.web.dto;

import com.moneyminder.domain.invest.profile.application.port.in.dto.request.InvestProfileServiceSaveReq;
import com.moneyminder.domain.invest.profile.domain.type.WorkType;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Pattern;
import lombok.Builder;

@Builder
public record InvestProfileSaveReq(

        @NotNull
        Integer birthYear,

        @NotNull
        Long annualSalary,

        @NotNull
        @Pattern(regexp = "EMPLOYEE|SME|SELF|NONE", message = "workType must be one of EMPLOYEE, SME, SELF, NONE")
        String workType,

        @NotNull
        Boolean homeless
) {

    public InvestProfileServiceSaveReq toService(Long userId) {
        return InvestProfileServiceSaveReq.builder()
                .userId(userId)
                .birthYear(birthYear)
                .annualSalary(annualSalary)
                .workType(WorkType.valueOf(workType))
                .homeless(homeless)
                .build();
    }
}

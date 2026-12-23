package com.moneyminder.domain.invest.profile.application.port.in.dto.request;

import com.moneyminder.domain.invest.profile.domain.InvestProfile;
import com.moneyminder.domain.invest.profile.domain.InvestProfilePatch;
import com.moneyminder.domain.invest.profile.domain.type.WorkType;
import com.moneyminder.global.exception.BaseException;
import com.moneyminder.global.exception.ResultCode;
import lombok.Builder;

@Builder
public record InvestProfileServicePatchReq(
        Long userId,
        Integer birthYear,
        Long annualSalary,
        WorkType workType,
        Boolean homeless
) {

    public InvestProfile toDomain(int currentYear) {
        if (!toPatch().isComplete()) {
            throw new BaseException(ResultCode.INVEST_PROFILE_NOT_FOUND);
        }

        return InvestProfile.create(userId, birthYear, annualSalary, workType, homeless, currentYear);
    }

    public InvestProfilePatch toPatch() {
        return InvestProfilePatch.builder()
                .birthYear(birthYear)
                .annualSalary(annualSalary)
                .workType(workType)
                .homeless(homeless)
                .build();
    }
}

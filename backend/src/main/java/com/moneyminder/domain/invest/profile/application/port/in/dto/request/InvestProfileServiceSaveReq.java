package com.moneyminder.domain.invest.profile.application.port.in.dto.request;

import com.moneyminder.domain.invest.profile.domain.InvestProfile;
import com.moneyminder.domain.invest.profile.domain.type.WorkType;
import lombok.Builder;

@Builder
public record InvestProfileServiceSaveReq(
        Long userId,
        int birthYear,
        long annualSalary,
        WorkType workType,
        boolean homeless
) {

    public InvestProfile toDomain(int currentYear) {
        return InvestProfile.create(userId, birthYear, annualSalary, workType, homeless, currentYear);
    }
}

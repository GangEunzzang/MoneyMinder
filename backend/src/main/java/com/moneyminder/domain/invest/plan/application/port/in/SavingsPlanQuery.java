package com.moneyminder.domain.invest.plan.application.port.in;

import com.moneyminder.domain.invest.plan.application.port.in.dto.response.SavingsPlanServiceRes;

public interface SavingsPlanQuery {

    SavingsPlanServiceRes getByUserId(Long userId);
}

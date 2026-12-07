package com.moneyminder.domain.invest.plan.application.port.in;

import com.moneyminder.domain.invest.plan.application.port.in.dto.response.SavingsPlanRes;

public interface SavingsPlanQuery {

    SavingsPlanRes getByUserId(Long userId);
}

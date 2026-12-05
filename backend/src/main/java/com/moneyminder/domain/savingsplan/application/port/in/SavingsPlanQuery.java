package com.moneyminder.domain.savingsplan.application.port.in;

import com.moneyminder.domain.savingsplan.application.port.in.dto.response.SavingsPlanServiceRes;

public interface SavingsPlanQuery {

    SavingsPlanServiceRes getByUserId(Long userId);
}

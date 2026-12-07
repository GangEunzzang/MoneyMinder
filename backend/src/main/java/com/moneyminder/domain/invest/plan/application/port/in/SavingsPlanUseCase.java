package com.moneyminder.domain.invest.plan.application.port.in;

import com.moneyminder.domain.invest.plan.application.port.in.dto.request.SavingsPlanServiceSaveReq;
import com.moneyminder.domain.invest.plan.application.port.in.dto.response.SavingsPlanServiceRes;

public interface SavingsPlanUseCase {

    SavingsPlanServiceRes save(SavingsPlanServiceSaveReq request);

    void deleteAllByUser(Long userId);
}

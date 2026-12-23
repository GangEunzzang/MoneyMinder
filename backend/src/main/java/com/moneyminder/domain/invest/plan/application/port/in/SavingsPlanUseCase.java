package com.moneyminder.domain.invest.plan.application.port.in;

import com.moneyminder.domain.invest.plan.application.port.in.dto.request.SavingsPlanServicePatchReq;
import com.moneyminder.domain.invest.plan.application.port.in.dto.request.SavingsPlanServiceSaveReq;
import com.moneyminder.domain.invest.plan.application.port.in.dto.request.SavingsPlanServiceWithdrawReq;
import com.moneyminder.domain.invest.plan.application.port.in.dto.response.SavingsPlanRes;

public interface SavingsPlanUseCase {

    SavingsPlanRes save(SavingsPlanServiceSaveReq request);

    SavingsPlanRes patch(SavingsPlanServicePatchReq request);

    void deleteAllByUser(SavingsPlanServiceWithdrawReq request);
}

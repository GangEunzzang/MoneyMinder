package com.moneyminder.domain.invest.profile.application.port.in;

import com.moneyminder.domain.invest.profile.application.port.in.dto.request.InvestProfileServiceSaveReq;
import com.moneyminder.domain.invest.profile.application.port.in.dto.request.InvestProfileServiceWithdrawReq;
import com.moneyminder.domain.invest.profile.application.port.in.dto.response.InvestProfileRes;

public interface InvestProfileUseCase {

    InvestProfileRes save(InvestProfileServiceSaveReq request);

    void deleteAllByUser(InvestProfileServiceWithdrawReq request);
}

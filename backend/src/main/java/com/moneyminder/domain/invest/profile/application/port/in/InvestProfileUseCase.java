package com.moneyminder.domain.invest.profile.application.port.in;

import com.moneyminder.domain.invest.profile.application.port.in.dto.request.InvestProfileServiceSaveReq;
import com.moneyminder.domain.invest.profile.application.port.in.dto.response.InvestProfileServiceRes;

public interface InvestProfileUseCase {

    InvestProfileServiceRes save(InvestProfileServiceSaveReq request);

    void deleteAllByUser(Long userId);
}

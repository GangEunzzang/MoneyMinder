package com.moneyminder.domain.invest.surplus.application.port.in;

import com.moneyminder.domain.invest.surplus.application.port.in.dto.response.SurplusServiceRes;

public interface SurplusQuery {

    SurplusServiceRes getRecent(Long userId, int months);
}

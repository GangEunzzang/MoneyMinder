package com.moneyminder.domain.invest.surplus.application.port.in;

import com.moneyminder.domain.invest.surplus.application.port.in.dto.response.SurplusRes;

public interface SurplusQuery {

    SurplusRes getRecent(Long userId, int months);
}

package com.moneyminder.domain.invest.market.application.port.in;

import com.moneyminder.domain.invest.market.application.port.in.dto.response.MarketIndicatorsRes;

public interface MarketQuery {

    MarketIndicatorsRes getIndicators();
}

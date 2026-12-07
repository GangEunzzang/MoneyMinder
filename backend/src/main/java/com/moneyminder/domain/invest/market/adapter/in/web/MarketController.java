package com.moneyminder.domain.invest.market.adapter.in.web;

import com.moneyminder.domain.invest.market.application.port.in.MarketQuery;
import com.moneyminder.domain.invest.market.application.port.in.dto.response.MarketIndicatorsRes;
import com.moneyminder.global.response.DataResponse;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

@Slf4j
@RequiredArgsConstructor
@RequestMapping("/api/v1/market-indicators")
@RestController
public class MarketController {

    private final MarketQuery marketQuery;

    @GetMapping
    public DataResponse<MarketIndicatorsRes> getIndicators() {
        return DataResponse.of(marketQuery.getIndicators());
    }
}

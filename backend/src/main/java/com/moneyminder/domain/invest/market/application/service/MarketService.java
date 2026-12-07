package com.moneyminder.domain.invest.market.application.service;

import com.moneyminder.domain.invest.market.application.port.in.MarketQuery;
import com.moneyminder.domain.invest.market.application.port.in.dto.response.MarketIndicatorsRes;
import com.moneyminder.domain.invest.market.application.port.out.QuoteProvider;
import com.moneyminder.domain.invest.market.application.port.out.ReferenceRateRepository;
import com.moneyminder.domain.invest.market.domain.MarketIndicators;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Slf4j
@RequiredArgsConstructor
@Service
public class MarketService implements MarketQuery {

    private final ReferenceRateRepository referenceRateRepository;
    private final QuoteProvider quoteProvider;

    @Override
    @Transactional(readOnly = true)
    public MarketIndicatorsRes getIndicators() {
        return MarketIndicatorsRes.fromDomain(
                MarketIndicators.of(referenceRateRepository.findAllInOrder(), quoteProvider.fetch()));
    }
}

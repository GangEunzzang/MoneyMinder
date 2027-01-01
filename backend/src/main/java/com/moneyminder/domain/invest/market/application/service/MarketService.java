package com.moneyminder.domain.invest.market.application.service;

import com.moneyminder.domain.invest.market.application.port.in.MarketQuery;
import com.moneyminder.domain.invest.market.application.port.in.dto.response.MarketIndicatorsRes;
import com.moneyminder.domain.invest.market.application.port.out.QuoteProvider;
import com.moneyminder.domain.invest.market.application.port.out.ReferenceRateRepository;
import com.moneyminder.domain.invest.market.domain.MarketIndicators;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Propagation;
import org.springframework.transaction.annotation.Transactional;

@Slf4j
@RequiredArgsConstructor
@Service
public class MarketService implements MarketQuery {

    private final ReferenceRateRepository referenceRateRepository;
    private final QuoteProvider quoteProvider;

    // 시세는 바깥 서버를 부른다. 트랜잭션을 열면 답이 늦는 동안 DB 연결을 붙잡는다
    @Override
    @Transactional(readOnly = true, propagation = Propagation.SUPPORTS)
    public MarketIndicatorsRes getIndicators() {
        return MarketIndicatorsRes.from(
                MarketIndicators.of(referenceRateRepository.findAllInOrder(), quoteProvider.fetch()));
    }
}

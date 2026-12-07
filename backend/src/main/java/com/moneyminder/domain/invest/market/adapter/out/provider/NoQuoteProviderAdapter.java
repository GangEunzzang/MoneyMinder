package com.moneyminder.domain.invest.market.adapter.out.provider;

import com.moneyminder.domain.invest.market.application.port.out.QuoteProvider;
import com.moneyminder.domain.invest.market.domain.Quote;
import java.util.List;
import org.springframework.stereotype.Component;

/** 시세를 받아 올 라이선스 있는 출처를 아직 정하지 않았다. 정해지면 이 어댑터를 바꾼다. */
@Component
public class NoQuoteProviderAdapter implements QuoteProvider {

    @Override
    public List<Quote> fetch() {
        return List.of();
    }
}

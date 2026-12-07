package com.moneyminder.domain.invest.market.application.port.out;

import com.moneyminder.domain.invest.market.domain.Quote;
import java.util.List;

public interface QuoteProvider {

    List<Quote> fetch();
}

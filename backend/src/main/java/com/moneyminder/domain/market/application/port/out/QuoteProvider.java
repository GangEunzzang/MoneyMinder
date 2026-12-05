package com.moneyminder.domain.market.application.port.out;

import com.moneyminder.domain.market.domain.Quote;
import java.util.List;

public interface QuoteProvider {

    List<Quote> fetch();
}

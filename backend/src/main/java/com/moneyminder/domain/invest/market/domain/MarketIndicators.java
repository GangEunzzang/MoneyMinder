package com.moneyminder.domain.invest.market.domain;

import java.util.List;
import lombok.Getter;
import org.springframework.util.Assert;

@Getter
public class MarketIndicators {

    private final List<ReferenceRate> rates;
    private final List<Quote> quotes;

    private MarketIndicators(List<ReferenceRate> rates, List<Quote> quotes) {
        Assert.notNull(rates, "rates must not be null");
        Assert.notNull(quotes, "quotes must not be null");

        this.rates = List.copyOf(rates);
        this.quotes = List.copyOf(quotes);
    }

    public static MarketIndicators of(List<ReferenceRate> rates, List<Quote> quotes) {
        return new MarketIndicators(rates, quotes);
    }

    public boolean isQuotesAvailable() {
        return !quotes.isEmpty();
    }
}

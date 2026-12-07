package com.moneyminder.domain.invest.market.application.port.in.dto.response;

import com.moneyminder.domain.invest.market.domain.MarketIndicators;
import java.time.LocalDate;
import java.util.List;

public record MarketIndicatorsRes(
        List<Rate> rates,
        List<QuoteItem> quotes,
        boolean quotesAvailable
) {

    public record Rate(
            String code,
            String label,
            double value,
            LocalDate asOf,
            String source
    ) {
    }

    public record QuoteItem(
            String code,
            String name,
            String group,
            double value,
            double changePercent
    ) {
    }

    public static MarketIndicatorsRes fromDomain(MarketIndicators indicators) {
        return new MarketIndicatorsRes(
                indicators.getRates().stream()
                        .map(rate -> new Rate(rate.code(), rate.label(), rate.value(), rate.asOf(), rate.source()))
                        .toList(),
                indicators.getQuotes().stream()
                        .map(quote -> new QuoteItem(quote.code(), quote.name(), quote.group(), quote.value(),
                                quote.changePercent()))
                        .toList(),
                indicators.isQuotesAvailable());
    }
}

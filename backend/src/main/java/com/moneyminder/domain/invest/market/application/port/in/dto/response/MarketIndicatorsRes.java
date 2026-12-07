package com.moneyminder.domain.invest.market.application.port.in.dto.response;

import com.moneyminder.domain.invest.market.domain.MarketIndicators;
import com.moneyminder.domain.invest.market.domain.Quote;
import com.moneyminder.domain.invest.market.domain.ReferenceRate;
import java.time.LocalDate;
import java.util.List;
import lombok.Builder;

@Builder
public record MarketIndicatorsRes(
        List<Rate> rates,
        List<QuoteItem> quotes,
        boolean quotesAvailable
) {

    @Builder
    public record Rate(
            String code,
            String label,
            double value,
            LocalDate asOf,
            String source
    ) {

        public static Rate from(ReferenceRate rate) {
            return Rate.builder()
                    .code(rate.code())
                    .label(rate.label())
                    .value(rate.value())
                    .asOf(rate.asOf())
                    .source(rate.source())
                    .build();
        }
    }

    @Builder
    public record QuoteItem(
            String code,
            String name,
            String group,
            double value,
            double changePercent,
            LocalDate asOf,
            String source
    ) {

        public static QuoteItem from(Quote quote) {
            return QuoteItem.builder()
                    .code(quote.code())
                    .name(quote.name())
                    .group(quote.group())
                    .value(quote.value())
                    .changePercent(quote.changePercent())
                    .asOf(quote.asOf())
                    .source(quote.source())
                    .build();
        }
    }

    public static MarketIndicatorsRes from(MarketIndicators indicators) {
        return MarketIndicatorsRes.builder()
                .rates(indicators.getRates().stream().map(Rate::from).toList())
                .quotes(indicators.getQuotes().stream().map(QuoteItem::from).toList())
                .quotesAvailable(indicators.isQuotesAvailable())
                .build();
    }
}

package com.moneyminder.domain.invest.market;

import static org.assertj.core.api.Assertions.assertThat;

import com.moneyminder.domain.invest.market.application.port.in.dto.response.MarketIndicatorsRes;
import com.moneyminder.domain.invest.market.application.service.MarketService;
import com.moneyminder.domain.invest.market.domain.MarketIndicators;
import com.moneyminder.domain.invest.market.domain.Quote;
import com.moneyminder.domain.invest.market.domain.ReferenceRate;
import java.time.LocalDate;
import java.util.List;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;

class MarketIndicatorsTest {

    private final List<ReferenceRate> rates = List.of(
            new ReferenceRate("BOK_BASE", "한국은행 기준금리", 3.25, LocalDate.of(2026, 11, 26), "한국은행"));

    @DisplayName("시세가 하나도 없으면 시세를 쓸 수 없다고 답한다.")
    @Test
    void withoutQuotes() {
        MarketIndicators indicators = MarketIndicators.of(rates, List.of());

        assertThat(indicators.isQuotesAvailable()).isFalse();
        assertThat(indicators.getRates()).hasSize(1);
    }

    @DisplayName("시세 출처가 붙으면 시세를 그대로 내보내고 쓸 수 있다고 답한다.")
    @Test
    void withQuotes() {
        MarketService marketService = new MarketService(() -> rates,
                () -> List.of(new Quote("KOSPI", "코스피", "국내 지수", 2750.5, -0.42, LocalDate.of(2026, 12, 4),
                        "ECOS(한국은행, 한국거래소)")));

        MarketIndicatorsRes response = marketService.getIndicators();

        assertThat(response.quotesAvailable()).isTrue();
        assertThat(response.quotes()).containsExactly(
                new MarketIndicatorsRes.QuoteItem("KOSPI", "코스피", "국내 지수", 2750.5, -0.42, LocalDate.of(2026, 12, 4),
                        "ECOS(한국은행, 한국거래소)"));
        assertThat(response.rates()).containsExactly(
                new MarketIndicatorsRes.Rate("BOK_BASE", "한국은행 기준금리", 3.25, LocalDate.of(2026, 11, 26), "한국은행"));
    }
}

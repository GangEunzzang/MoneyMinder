package com.moneyminder.domain.invest.market;

import static com.moneyminder.domain.invest.market.MarketTestHelper.*;
import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.within;
import static org.junit.jupiter.api.Assertions.assertAll;

import com.moneyminder.ControllerTest;
import com.moneyminder.SeedData;
import io.restassured.response.ExtractableResponse;
import io.restassured.response.Response;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.http.HttpStatus;

public class MarketControllerTest extends ControllerTest {

    @Autowired
    private SeedData seedData;

    @BeforeEach
    void seed() {
        seedData.loadInvestSeed();
    }

    @DisplayName("토큰이 없으면 401 을 준다.")
    @Test
    void whenNoToken_thenUnauthorized() {
        assertThat(토큰_없이_시장_지표_조회_요청().statusCode()).isEqualTo(HttpStatus.UNAUTHORIZED.value());
    }

    @DisplayName("기준 금리 둘을 주고, ECOS 키가 없으면 시세는 비어 있다.")
    @Test
    void whenGetIndicators_thenRatesWithoutQuotes() {
        ExtractableResponse<Response> response = 시장_지표_조회_요청();

        assertAll(
                () -> assertThat(response.statusCode()).isEqualTo(HttpStatus.OK.value()),
                () -> assertThat(response.jsonPath().getMap("data"))
                        .containsOnlyKeys("rates", "quotes", "quotesAvailable"),
                () -> assertThat(response.jsonPath().getMap("data.rates[0]"))
                        .containsOnlyKeys("code", "label", "value", "asOf", "source"),
                () -> assertThat(response.jsonPath().getList("data.rates.code", String.class))
                        .containsExactly("BOK_BASE", "DEPOSIT_NEW"),
                () -> assertThat(response.jsonPath().getList("data.rates.label", String.class))
                        .containsExactly("한국은행 기준금리", "신규 정기예금 평균"),
                () -> assertThat(response.jsonPath().getDouble("data.rates[0].value")).isCloseTo(3.25, within(1e-9)),
                () -> assertThat(response.jsonPath().getString("data.rates[0].asOf")).isEqualTo("2026-11-26"),
                () -> assertThat(response.jsonPath().getDouble("data.rates[1].value")).isCloseTo(3.56, within(1e-9)),
                () -> assertThat(response.jsonPath().getString("data.rates[1].asOf")).isEqualTo("2026-10-31"),
                () -> assertThat(response.jsonPath().getList("data.quotes")).isEmpty(),
                () -> assertThat(response.jsonPath().getBoolean("data.quotesAvailable")).isFalse()
        );
    }
}

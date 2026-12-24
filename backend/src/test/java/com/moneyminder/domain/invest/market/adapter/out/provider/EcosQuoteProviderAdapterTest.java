package com.moneyminder.domain.invest.market.adapter.out.provider;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.client.ExpectedCount.manyTimes;
import static org.springframework.test.web.client.ExpectedCount.never;
import static org.springframework.test.web.client.match.MockRestRequestMatchers.requestTo;
import static org.springframework.test.web.client.response.MockRestResponseCreators.withServerError;
import static org.springframework.test.web.client.response.MockRestResponseCreators.withSuccess;

import com.moneyminder.domain.invest.market.domain.Quote;
import java.time.Clock;
import java.time.Instant;
import java.time.LocalDate;
import java.time.ZoneId;
import java.time.ZoneOffset;
import java.util.List;
import java.util.concurrent.atomic.AtomicReference;
import org.hamcrest.Matchers;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.springframework.http.MediaType;
import org.springframework.test.web.client.MockRestServiceServer;
import org.springframework.web.client.RestClient;

class EcosQuoteProviderAdapterTest {

    private static final String KOSPI = """
            {"StatisticSearch":{"list_total_count":2,"row":[
              {"TIME":"20261204","DATA_VALUE":"5300.00"},
              {"TIME":"20261203","DATA_VALUE":"5000.00"}]}}
            """;
    private static final String KOSDAQ = """
            {"StatisticSearch":{"list_total_count":1,"row":[{"TIME":"20261204","DATA_VALUE":"1100.5"}]}}
            """;
    private static final String USD = """
            {"StatisticSearch":{"list_total_count":2,"row":[
              {"TIME":"20261204","DATA_VALUE":"1321"},
              {"TIME":"20261207","DATA_VALUE":"1317.3"}]}}
            """;

    private final EcosProperties properties = new EcosProperties();
    private final AtomicReference<Instant> now = new AtomicReference<>(Instant.parse("2026-12-07T03:00:00Z"));
    private final Clock clock = new Clock() {
        @Override
        public ZoneId getZone() {
            return ZoneOffset.UTC;
        }

        @Override
        public Clock withZone(ZoneId zone) {
            return Clock.fixed(now.get(), zone);
        }

        @Override
        public Instant instant() {
            return now.get();
        }
    };
    private RestClient.Builder builder;
    private MockRestServiceServer server;

    @BeforeEach
    void setUp() {
        properties.setApiKey("KEY");
        builder = RestClient.builder();
        server = MockRestServiceServer.bindTo(builder).build();
    }

    private void respond(String item, String body) {
        server.expect(manyTimes(), requestTo(Matchers.containsString("/" + item)))
                .andRespond(withSuccess(body, MediaType.APPLICATION_JSON));
    }

    @DisplayName("코스피 · 코스닥 · 원/달러를 마지막 값, 직전 대비 등락률, 기준일, 출처로 돌려준다.")
    @Test
    void fetchesLatestValues() {
        respond("0001000", KOSPI);
        respond("0089000", KOSDAQ);
        respond("0000001", USD);

        List<Quote> quotes = new EcosQuoteProviderAdapter(properties, builder, clock).fetch();

        assertThat(quotes).containsExactly(
                new Quote("KOSPI", "코스피", "국내 지수", 5300.0, 6.0, LocalDate.of(2026, 12, 4), "ECOS(한국은행, 한국거래소)"),
                new Quote("KOSDAQ", "코스닥", "국내 지수", 1100.5, 0.0, LocalDate.of(2026, 12, 4), "ECOS(한국은행, 한국거래소)"),
                new Quote("USD_KRW", "원/달러", "환율", 1317.3, -0.28, LocalDate.of(2026, 12, 7), "ECOS(한국은행)"));
    }

    @DisplayName("키가 없으면 ECOS 를 부르지 않고 빈 목록을 준다.")
    @Test
    void withoutKey() {
        properties.setApiKey("");
        server.expect(never(), requestTo(Matchers.anything()));

        assertThat(new EcosQuoteProviderAdapter(properties, builder, clock).fetch()).isEmpty();
        server.verify();
    }

    @DisplayName("새로 받는 주기 안에서는 다시 부르지 않고, 주기가 지나 실패하면 직전 값을 유지한다.")
    @Test
    void cachesAndKeepsLastOnFailure() {
        respond("0001000", KOSPI);
        respond("0089000", KOSDAQ);
        respond("0000001", USD);
        EcosQuoteProviderAdapter adapter = new EcosQuoteProviderAdapter(properties, builder, clock);
        List<Quote> first = adapter.fetch();

        server.reset();
        server.expect(never(), requestTo(Matchers.anything()));
        now.set(now.get().plusSeconds(30 * 60));
        assertThat(adapter.fetch()).isEqualTo(first);
        server.verify();

        server.reset();
        server.expect(manyTimes(), requestTo(Matchers.anything())).andRespond(withServerError());
        now.set(now.get().plusSeconds(2 * 60 * 60));
        assertThat(adapter.fetch()).isEqualTo(first);
    }

    @DisplayName("ECOS 가 자료 없음으로 답하면 그 지표는 뺀다.")
    @Test
    void noDataRow() {
        String none = """
                {"RESULT":{"CODE":"INFO-200","MESSAGE":"해당하는 데이터가 없습니다."}}
                """;
        respond("0001000", none);
        respond("0089000", KOSDAQ);
        respond("0000001", USD);

        List<Quote> quotes = new EcosQuoteProviderAdapter(properties, builder, clock).fetch();

        assertThat(quotes).extracting(Quote::code).containsExactly("KOSDAQ", "USD_KRW");
    }

    @DisplayName("처음부터 다 실패하면 빈 목록을 한 시간 붙들지 않고 곧 다시 부른다.")
    @Test
    void retriesSoonWhenNothingLoaded() {
        server.expect(manyTimes(), requestTo(Matchers.anything())).andRespond(withServerError());
        EcosQuoteProviderAdapter adapter = new EcosQuoteProviderAdapter(properties, builder, clock);
        assertThat(adapter.fetch()).isEmpty();

        server.reset();
        respond("0001000", KOSPI);
        respond("0089000", KOSDAQ);
        respond("0000001", USD);
        now.set(now.get().plusSeconds(60));

        assertThat(adapter.fetch()).hasSize(3);
    }
}

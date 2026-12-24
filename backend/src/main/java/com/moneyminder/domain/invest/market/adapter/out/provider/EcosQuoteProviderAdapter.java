package com.moneyminder.domain.invest.market.adapter.out.provider;

import com.fasterxml.jackson.databind.JsonNode;
import com.moneyminder.domain.invest.market.application.port.out.QuoteProvider;
import com.moneyminder.domain.invest.market.domain.Quote;
import java.time.Clock;
import java.time.Duration;
import java.time.Instant;
import java.time.LocalDate;
import java.time.ZoneId;
import java.time.format.DateTimeFormatter;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.List;
import java.util.Optional;
import java.util.concurrent.locks.ReentrantLock;
import java.util.stream.StreamSupport;
import lombok.extern.slf4j.Slf4j;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.http.client.SimpleClientHttpRequestFactory;
import org.springframework.stereotype.Component;
import org.springframework.util.StringUtils;
import org.springframework.web.client.RestClient;

@Slf4j
@Component
public class EcosQuoteProviderAdapter implements QuoteProvider {

    private static final ZoneId SEOUL = ZoneId.of("Asia/Seoul");
    private static final DateTimeFormatter DAY = DateTimeFormatter.BASIC_ISO_DATE;
    private static final int LOOKBACK_DAYS = 10;
    private static final int MAX_ROWS = 10;
    private static final Duration CONNECT_TIMEOUT = Duration.ofSeconds(2);
    private static final Duration READ_TIMEOUT = Duration.ofSeconds(3);
    private static final long EMPTY_RETRY_MINUTES = 1;

    static final List<Series> SERIES = List.of(
            new Series("KOSPI", "코스피", "국내 지수", "802Y001", "0001000", "ECOS(한국은행, 한국거래소)"),
            new Series("KOSDAQ", "코스닥", "국내 지수", "802Y001", "0089000", "ECOS(한국은행, 한국거래소)"),
            new Series("USD_KRW", "원/달러", "환율", "731Y001", "0000001", "ECOS(한국은행)"));

    private final EcosProperties properties;
    private final RestClient restClient;
    private final Clock clock;

    private final ReentrantLock refreshing = new ReentrantLock();

    private volatile List<Quote> cached = List.of();
    private volatile Instant cachedAt = Instant.EPOCH;

    @Autowired
    public EcosQuoteProviderAdapter(EcosProperties properties, RestClient.Builder builder) {
        this(properties, builder.requestFactory(withTimeouts()), Clock.system(SEOUL));
    }

    EcosQuoteProviderAdapter(EcosProperties properties, RestClient.Builder builder, Clock clock) {
        this.properties = properties;
        this.restClient = builder.baseUrl(properties.getBaseUrl()).build();
        this.clock = clock;
    }

    private static SimpleClientHttpRequestFactory withTimeouts() {
        SimpleClientHttpRequestFactory factory = new SimpleClientHttpRequestFactory();
        factory.setConnectTimeout(CONNECT_TIMEOUT);
        factory.setReadTimeout(READ_TIMEOUT);

        return factory;
    }

    // 한 요청이 새로 받는 동안 나머지는 기다리지 않고 직전 값을 받는다
    @Override
    public List<Quote> fetch() {
        if (!StringUtils.hasText(properties.getApiKey())) return List.of();
        if (isFresh() || !refreshing.tryLock()) return cached;

        try {
            return isFresh() ? cached : refresh();
        } finally {
            refreshing.unlock();
        }
    }

    private boolean isFresh() {
        long keepMinutes = cached.isEmpty() ? EMPTY_RETRY_MINUTES : properties.getRefreshMinutes();

        return Duration.between(cachedAt, clock.instant()).toMinutes() < keepMinutes;
    }

    private List<Quote> refresh() {
        Instant now = clock.instant();
        List<Quote> fresh = new ArrayList<>();
        for (Series series : SERIES) {
            load(series).ifPresent(fresh::add);
        }
        // 일부만 실패하면 지표가 하나씩 사라지지 않게 직전 묶음을 유지한다.
        if (fresh.size() < SERIES.size() && !cached.isEmpty()) {
            cachedAt = now;
            return cached;
        }
        cached = List.copyOf(fresh);
        cachedAt = now;
        return cached;
    }

    private Optional<Quote> load(Series series) {
        LocalDate today = LocalDate.now(clock.withZone(SEOUL));
        String from = today.minusDays(LOOKBACK_DAYS).format(DAY);
        String to = today.format(DAY);

        try {
            JsonNode body = restClient.get()
                    .uri("/StatisticSearch/{key}/json/kr/1/{count}/{stat}/D/{from}/{to}/{item}",
                            properties.getApiKey(), MAX_ROWS, series.statCode(), from, to, series.itemCode())
                    .retrieve()
                    .body(JsonNode.class);

            return toQuote(series, body);
        } catch (Exception e) {
            // 연결 오류 메시지에는 인증키가 든 주소가 그대로 들어 있다
            log.warn("ECOS 시세 조회 실패: {} {}", series.code(), e.getClass().getSimpleName());
            return Optional.empty();
        }
    }

    static Optional<Quote> toQuote(Series series, JsonNode body) {
        if (body == null || !body.path("StatisticSearch").path("row").isArray()) return Optional.empty();

        List<JsonNode> rows = StreamSupport.stream(body.path("StatisticSearch").path("row").spliterator(), false)
                .filter(row -> StringUtils.hasText(row.path("DATA_VALUE").asText()))
                .sorted(Comparator.comparing(row -> row.path("TIME").asText()))
                .toList();
        if (rows.isEmpty()) return Optional.empty();

        JsonNode last = rows.get(rows.size() - 1);
        double value = Double.parseDouble(last.path("DATA_VALUE").asText());
        double change = 0;
        if (rows.size() > 1) {
            double previous = Double.parseDouble(rows.get(rows.size() - 2).path("DATA_VALUE").asText());
            if (previous != 0) change = Math.round((value / previous - 1) * 10_000) / 100.0;
        }

        return Optional.of(new Quote(series.code(), series.name(), series.group(), value, change,
                LocalDate.parse(last.path("TIME").asText(), DAY), series.source()));
    }

    record Series(String code, String name, String group, String statCode, String itemCode, String source) {
    }
}

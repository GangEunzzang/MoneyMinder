package com.moneyminder.global.config;

import static org.assertj.core.api.Assertions.assertThat;

import java.time.Clock;
import java.time.Instant;
import java.time.LocalDate;
import java.time.YearMonth;
import java.util.TimeZone;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;

class ClockConfigTest {

    @DisplayName("서버 시간대가 UTC 여도 달과 날은 한국 기준으로 넘어간다.")
    @Test
    void clockUsesServiceZoneRegardlessOfServerZone() {
        TimeZone original = TimeZone.getDefault();
        TimeZone.setDefault(TimeZone.getTimeZone("UTC"));
        try {
            Clock clock = new ClockConfig().clock();
            Instant koreanNewMonth = Instant.parse("2026-11-30T15:30:00Z");
            Clock fixed = Clock.fixed(koreanNewMonth, clock.getZone());

            assertThat(clock.getZone()).isEqualTo(ClockConfig.SERVICE_ZONE);
            assertThat(YearMonth.now(fixed)).isEqualTo(YearMonth.of(2026, 12));
            assertThat(LocalDate.now(fixed)).isEqualTo(LocalDate.of(2026, 12, 1));
        } finally {
            TimeZone.setDefault(original);
        }
    }
}

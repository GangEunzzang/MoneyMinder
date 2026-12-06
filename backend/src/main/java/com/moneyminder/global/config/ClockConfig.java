package com.moneyminder.global.config;

import java.time.Clock;
import java.time.ZoneId;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;

/**
 * 결제일·자동기록은 "오늘" 이 무엇이냐에 따라 답이 달라진다.
 * LocalDate.now() 를 직접 부르면 그 분기를 테스트에서 고정할 수 없다.
 */
@Configuration
public class ClockConfig {

    /** 거래일은 사용자가 한국에서 적은 날짜다. 서버가 UTC 로 떠도 달과 날이 그 기준으로 바뀌어야 한다. */
    public static final ZoneId SERVICE_ZONE = ZoneId.of("Asia/Seoul");

    @Bean
    public Clock clock() {
        return Clock.system(SERVICE_ZONE);
    }
}

package com.moneyminder.global.http;

import java.time.Duration;
import org.springframework.http.client.SimpleClientHttpRequestFactory;

public final class TimeoutRequestFactory {

    private static final Duration CONNECT_TIMEOUT = Duration.ofSeconds(3);
    private static final Duration READ_TIMEOUT = Duration.ofSeconds(5);

    private TimeoutRequestFactory() {
    }

    public static SimpleClientHttpRequestFactory create() {
        return create(CONNECT_TIMEOUT, READ_TIMEOUT);
    }

    public static SimpleClientHttpRequestFactory create(Duration connectTimeout, Duration readTimeout) {
        SimpleClientHttpRequestFactory factory = new SimpleClientHttpRequestFactory();
        factory.setConnectTimeout(connectTimeout);
        factory.setReadTimeout(readTimeout);

        return factory;
    }
}

package com.moneyminder.global.monitoring;

import java.time.Clock;
import java.time.Duration;
import java.time.Instant;
import java.util.HashMap;
import java.util.Map;
import org.springframework.stereotype.Component;

@Component
public class RepeatedFailureDetector {

    static final int THRESHOLD = 5;
    static final Duration WINDOW = Duration.ofHours(1);
    static final Duration QUIET = Duration.ofDays(1);
    static final int MAX_KEYS = 10_000;

    private final Clock clock;
    private final Map<RepeatedFailure, Count> counts = new HashMap<>();

    public RepeatedFailureDetector(Clock clock) {
        this.clock = clock;
    }

    /** 같은 실패가 한 시간 안에 다섯 번째일 때만 true. 그 뒤 하루는 같은 실패로 다시 알리지 않는다. */
    public synchronized boolean record(RepeatedFailure failure) {
        Instant now = clock.instant();

        if (!counts.containsKey(failure) && counts.size() >= MAX_KEYS) {
            counts.values().removeIf(count -> !now.isBefore(count.expiresAt));
            if (counts.size() >= MAX_KEYS) {
                return false;
            }
        }

        Count count = counts.get(failure);
        if (count == null || !now.isBefore(count.expiresAt)) {
            count = new Count(now.plus(WINDOW));
            counts.put(failure, count);
        }

        count.times++;
        if (count.times != THRESHOLD) {
            return false;
        }

        count.expiresAt = now.plus(QUIET);
        return true;
    }

    private static final class Count {

        private int times;
        private Instant expiresAt;

        private Count(Instant expiresAt) {
            this.expiresAt = expiresAt;
        }
    }
}

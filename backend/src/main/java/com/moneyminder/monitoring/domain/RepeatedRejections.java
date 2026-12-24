package com.moneyminder.monitoring.domain;

import com.moneyminder.global.failure.RequestRejected;
import java.time.Duration;
import java.time.Instant;
import java.util.HashMap;
import java.util.Map;

public class RepeatedRejections {

    private static final int THRESHOLD = 5;
    private static final Duration WINDOW = Duration.ofHours(1);
    static final String CRITERIA = WINDOW.toHours() + "시간 내 " + THRESHOLD + "회";
    private static final Duration QUIET = Duration.ofDays(1);
    private static final int MAX_KEYS = 10_000;

    private static final int UNAUTHORIZED = 401;
    /** 오래 쉰 사람의 토큰이 만료되는 것은 정상이라 세지 않는다. */
    private static final String REISSUE_PATH = "/api/v1/auth/reissue";

    private final Map<RequestRejected, Count> counts = new HashMap<>();

    /** 같은 실패가 한 시간 안에 다섯 번째일 때만 true. 그 뒤 하루는 같은 실패로 다시 알리지 않는다. */
    public synchronized boolean record(RequestRejected rejection, Instant now) {
        if (rejection.status() == UNAUTHORIZED || rejection.path().equals(REISSUE_PATH)) {
            return false;
        }

        if (!counts.containsKey(rejection) && counts.size() >= MAX_KEYS) {
            counts.values().removeIf(count -> !now.isBefore(count.expiresAt));
            if (counts.size() >= MAX_KEYS) {
                return false;
            }
        }

        Count count = counts.get(rejection);
        if (count == null || !now.isBefore(count.expiresAt)) {
            count = new Count(now.plus(WINDOW));
            counts.put(rejection, count);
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

package com.moneyminder.monitoring.domain;

import com.moneyminder.global.failure.RequestCrashed;
import com.moneyminder.global.failure.RequestRejected;
import java.time.Instant;
import java.util.ArrayList;
import java.util.List;

public record Alert(Level level, String title, List<String> details, Instant occurredAt) {

    public enum Level {
        WARNING, ERROR
    }

    public static Alert of(RequestCrashed crash, int missed, Instant now) {
        List<String> details = new ArrayList<>(List.of(
                crash.method() + " " + crash.path(),
                crash.errorType() + " · " + crash.thrownAt(),
                "추적 번호 " + crash.traceId()));
        if (missed > 0) {
            details.add("지난 알림 뒤로 " + missed + "번 더 났습니다");
        }

        return new Alert(Level.ERROR, "서버 오류가 났습니다", List.copyOf(details), now);
    }

    public static Alert of(RequestRejected rejection, Instant now) {
        return new Alert(Level.WARNING, "같은 요청이 계속 실패합니다", List.of(
                rejection.method() + " " + rejection.path(),
                (rejection.status() + " " + rejection.reason()).strip(),
                rejection.user()), now);
    }
}

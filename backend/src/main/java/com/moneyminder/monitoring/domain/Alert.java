package com.moneyminder.monitoring.domain;

import com.moneyminder.global.failure.RequestCrashed;
import com.moneyminder.global.failure.RequestRejected;
import com.moneyminder.global.failure.TaskCrashed;
import java.time.Instant;
import java.util.ArrayList;
import java.util.List;

public record Alert(Level level, String title, List<String> details, Instant occurredAt) {

    public enum Level {
        WARNING, ERROR
    }

    public static Alert of(RequestCrashed crash, int missed, Instant now) {
        return crashed("서버 오류가 났습니다", crash.method() + " " + crash.path(),
                crash.errorType(), crash.thrownAt(), crash.traceId(), missed, now);
    }

    public static Alert of(TaskCrashed crash, int missed, Instant now) {
        return crashed("뒤에서 도는 작업이 실패했습니다", crash.task(),
                crash.errorType(), crash.thrownAt(), crash.traceId(), missed, now);
    }

    private static Alert crashed(String title, String place, String errorType, String thrownAt, String traceId,
            int missed, Instant now) {
        List<String> details = new ArrayList<>(List.of(
                place, errorType + " · " + thrownAt, "추적 번호 " + traceId));
        if (missed > 0) {
            details.add("지난 알림 뒤로 " + missed + "번 더 났습니다");
        }

        return new Alert(Level.ERROR, title, List.copyOf(details), now);
    }

    public static Alert of(RequestRejected rejection, Instant now) {
        return new Alert(Level.WARNING, "같은 요청이 계속 실패합니다", List.of(
                rejection.method() + " " + rejection.path(),
                (rejection.status() + " " + rejection.reason()).strip(),
                rejection.user()), now);
    }
}

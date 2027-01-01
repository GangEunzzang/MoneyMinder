package com.moneyminder.monitoring.domain;

import com.moneyminder.global.failure.RequestCrashed;
import com.moneyminder.global.failure.RequestRejected;
import com.moneyminder.global.failure.TaskCrashed;
import java.time.Instant;
import java.util.ArrayList;
import java.util.List;

/** target 은 실패한 요청이나 작업, fields 는 원인을 찾는 단서다. */
public record Alert(Level level, String title, Field target, List<Field> fields, Instant occurredAt) {

    public enum Level {
        WARNING, ERROR
    }

    public record Field(String label, String value) {

    }

    public static Alert of(RequestCrashed crash, int missed, Instant now) {
        return crashed("서버 오류", new Field("요청", crash.method() + " " + crash.path()),
                crash.errorType(), crash.thrownAt(), crash.traceId(), missed, now);
    }

    public static Alert of(TaskCrashed crash, int missed, Instant now) {
        return crashed("백그라운드 작업 실패", new Field("작업", crash.task()),
                crash.errorType(), crash.thrownAt(), crash.traceId(), missed, now);
    }

    public static Alert of(RequestRejected rejection, Instant now) {
        return new Alert(Level.WARNING, "요청 반복 실패",
                new Field("요청", rejection.method() + " " + rejection.path()),
                List.of(new Field("응답", (rejection.status() + " " + rejection.reason()).strip()),
                        new Field("사용자", rejection.user()),
                        new Field("발생", RepeatedRejections.CRITERIA)), now);
    }

    private static Alert crashed(String title, Field target, String errorType, String thrownAt, String traceId,
            int missed, Instant now) {
        List<Field> fields = new ArrayList<>(List.of(
                new Field("오류", errorType), new Field("위치", thrownAt), new Field("추적 번호", traceId)));
        if (missed > 0) {
            fields.add(new Field("추가 발생", "직전 알림 이후 " + missed + "건"));
        }

        return new Alert(Level.ERROR, title, target, List.copyOf(fields), now);
    }
}

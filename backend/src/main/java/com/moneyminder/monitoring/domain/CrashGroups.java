package com.moneyminder.monitoring.domain;

import com.moneyminder.global.failure.RequestCrashed;
import com.moneyminder.global.failure.TaskCrashed;
import java.time.Duration;
import java.time.Instant;
import java.util.HashMap;
import java.util.Map;
import java.util.OptionalInt;

/** 같은 오류는 10분에 한 번만 알린다. 주소는 번호를 뺀 모양이라 묶음 수는 코드 크기를 넘지 않는다. */
public class CrashGroups {

    private static final Duration QUIET = Duration.ofMinutes(10);

    private final Map<Key, Group> groups = new HashMap<>();

    /** 알릴 차례면 지난 알림 뒤로 넘긴 횟수를, 아니면 빈 값을 준다. */
    public OptionalInt record(RequestCrashed crash, Instant now) {
        return record(new Key(crash.method() + " " + crash.path(), crash.errorType(), crash.thrownAt()), now);
    }

    public OptionalInt record(TaskCrashed crash, Instant now) {
        return record(new Key(crash.task(), crash.errorType(), crash.thrownAt()), now);
    }

    private synchronized OptionalInt record(Key crash, Instant now) {
        Group group = groups.computeIfAbsent(crash, key -> new Group(now));

        if (now.isBefore(group.quietUntil)) {
            group.missed++;
            return OptionalInt.empty();
        }

        int missed = group.missed;
        group.missed = 0;
        group.quietUntil = now.plus(QUIET);

        return OptionalInt.of(missed);
    }

    private record Key(String place, String errorType, String thrownAt) {

    }

    private static final class Group {

        private int missed;
        private Instant quietUntil;

        private Group(Instant quietUntil) {
            this.quietUntil = quietUntil;
        }
    }
}

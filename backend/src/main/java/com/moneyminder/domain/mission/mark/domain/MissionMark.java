package com.moneyminder.domain.mission.mark.domain;

import com.moneyminder.domain.mission.mark.domain.type.MarkKind;
import com.moneyminder.global.exception.BaseException;
import com.moneyminder.global.exception.ResultCode;
import java.time.LocalDate;
import java.time.format.DateTimeParseException;
import lombok.Builder;
import lombok.Getter;
import org.springframework.util.Assert;

/**
 * 사용자가 미션에서 남긴 표시. 거래에서 다시 계산할 수 없는 것만 담는다.
 */
@Getter
public class MissionMark {

    private final Long id;
    private final Long userId;
    private final MarkKind kind;
    private final String key;

    @Builder
    private MissionMark(Long id, Long userId, MarkKind kind, String key) {
        Assert.notNull(userId, "userId must not be null");
        Assert.notNull(kind, "kind must not be null");
        Assert.hasText(key, "key must not be empty");

        this.id = id;
        this.userId = userId;
        this.kind = kind;
        this.key = key;
    }

    public static MissionMark create(Long userId, MarkKind kind, String key) {
        if (kind == MarkKind.CONFIRMED_DAY) {
            validateDay(key);
        }

        return MissionMark.builder()
                .userId(userId)
                .kind(kind)
                .key(key)
                .build();
    }

    private static void validateDay(String key) {
        try {
            LocalDate.parse(key);
        } catch (DateTimeParseException e) {
            throw new BaseException(ResultCode.MISSION_MARK_INVALID_KEY);
        }
    }
}

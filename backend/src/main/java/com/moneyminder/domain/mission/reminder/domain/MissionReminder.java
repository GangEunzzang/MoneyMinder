package com.moneyminder.domain.mission.reminder.domain;

import com.moneyminder.global.exception.BaseException;
import com.moneyminder.global.exception.ResultCode;
import lombok.Builder;
import lombok.Getter;
import org.springframework.util.Assert;

@Getter
public class MissionReminder {

    private static final int LAST_HOUR = 23;

    private final Long id;
    private final Long userId;
    private int remindHour;

    @Builder
    private MissionReminder(Long id, Long userId, int remindHour) {
        Assert.notNull(userId, "userId must not be null");

        this.id = id;
        this.userId = userId;
        this.remindHour = validateHour(remindHour);
    }

    public static MissionReminder create(Long userId, int remindHour) {
        return MissionReminder.builder()
                .userId(userId)
                .remindHour(remindHour)
                .build();
    }

    public void changeHour(int remindHour) {
        this.remindHour = validateHour(remindHour);
    }

    private int validateHour(int remindHour) {
        if (remindHour < 0 || remindHour > LAST_HOUR) {
            throw new BaseException(ResultCode.MISSION_REMINDER_INVALID_HOUR);
        }

        return remindHour;
    }
}

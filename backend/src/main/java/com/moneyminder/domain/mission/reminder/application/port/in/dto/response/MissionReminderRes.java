package com.moneyminder.domain.mission.reminder.application.port.in.dto.response;

import com.moneyminder.domain.mission.reminder.domain.MissionReminder;
import lombok.Builder;

@Builder
public record MissionReminderRes(
        int remindHour
) {

    public static MissionReminderRes from(MissionReminder reminder) {
        return MissionReminderRes.builder()
                .remindHour(reminder.getRemindHour())
                .build();
    }
}

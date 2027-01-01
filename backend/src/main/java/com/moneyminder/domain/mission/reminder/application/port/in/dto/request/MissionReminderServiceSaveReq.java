package com.moneyminder.domain.mission.reminder.application.port.in.dto.request;

import lombok.Builder;

@Builder
public record MissionReminderServiceSaveReq(
        Long userId,
        int remindHour
) {
}

package com.moneyminder.domain.mission.reminder.application.port.in.dto.request;

import lombok.Builder;

@Builder
public record MissionReminderServiceWithdrawReq(
        Long userId
) {
}

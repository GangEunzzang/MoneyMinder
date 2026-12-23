package com.moneyminder.domain.mission.reminder.adapter.in.web.dto;

import com.moneyminder.domain.mission.reminder.application.port.in.dto.request.MissionReminderServiceSaveReq;
import jakarta.validation.constraints.NotNull;
import lombok.Builder;

@Builder
public record MissionReminderSaveReq(

        @NotNull
        Integer remindHour
) {

    public MissionReminderServiceSaveReq toService(Long userId) {
        return MissionReminderServiceSaveReq.builder()
                .userId(userId)
                .remindHour(remindHour)
                .build();
    }
}

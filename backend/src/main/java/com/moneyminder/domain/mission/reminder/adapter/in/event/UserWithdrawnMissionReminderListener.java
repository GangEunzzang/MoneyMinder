package com.moneyminder.domain.mission.reminder.adapter.in.event;

import com.moneyminder.domain.account.user.domain.event.UserEvent;
import com.moneyminder.domain.mission.reminder.application.port.in.MissionReminderUseCase;
import com.moneyminder.domain.mission.reminder.application.port.in.dto.request.MissionReminderServiceWithdrawReq;
import lombok.RequiredArgsConstructor;
import org.springframework.context.event.EventListener;
import org.springframework.stereotype.Component;

@RequiredArgsConstructor
@Component
public class UserWithdrawnMissionReminderListener {

    private final MissionReminderUseCase missionReminderUseCase;

    @EventListener
    public void on(UserEvent.Withdrawn event) {
        missionReminderUseCase.deleteAllByUser(MissionReminderServiceWithdrawReq.builder()
                .userId(event.userId())
                .build());
    }
}

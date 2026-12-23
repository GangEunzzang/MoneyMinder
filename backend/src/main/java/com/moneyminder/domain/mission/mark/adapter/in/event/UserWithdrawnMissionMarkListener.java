package com.moneyminder.domain.mission.mark.adapter.in.event;

import com.moneyminder.domain.account.user.domain.event.UserEvent;
import com.moneyminder.domain.mission.mark.application.port.in.MissionMarkUseCase;
import com.moneyminder.domain.mission.mark.application.port.in.dto.request.MissionMarkServiceWithdrawReq;
import lombok.RequiredArgsConstructor;
import org.springframework.context.event.EventListener;
import org.springframework.stereotype.Component;

@RequiredArgsConstructor
@Component
public class UserWithdrawnMissionMarkListener {

    private final MissionMarkUseCase missionMarkUseCase;

    @EventListener
    public void on(UserEvent.Withdrawn event) {
        missionMarkUseCase.deleteAllByUser(MissionMarkServiceWithdrawReq.builder()
                .userId(event.userId())
                .build());
    }
}

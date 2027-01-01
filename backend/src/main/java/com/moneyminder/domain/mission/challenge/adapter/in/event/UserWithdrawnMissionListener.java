package com.moneyminder.domain.mission.challenge.adapter.in.event;

import com.moneyminder.domain.account.user.domain.event.UserEvent;
import com.moneyminder.domain.mission.challenge.application.port.in.MissionUseCase;
import com.moneyminder.domain.mission.challenge.application.port.in.dto.request.MissionServiceWithdrawReq;
import lombok.RequiredArgsConstructor;
import org.springframework.context.event.EventListener;
import org.springframework.stereotype.Component;

@RequiredArgsConstructor
@Component
public class UserWithdrawnMissionListener {

    private final MissionUseCase missionUseCase;

    @EventListener
    public void on(UserEvent.Withdrawn event) {
        missionUseCase.deleteAllByUser(MissionServiceWithdrawReq.builder()
                .userId(event.userId())
                .build());
    }
}

package com.moneyminder.domain.account.user.adapter.out.mission;

import com.moneyminder.domain.mission.application.port.in.MissionUseCase;
import com.moneyminder.domain.account.user.application.port.out.OwnedDataEraser;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Component;

@RequiredArgsConstructor
@Component
public class UserMissionEraserAdapter implements OwnedDataEraser {

    private final MissionUseCase missionUseCase;

    @Override
    public void eraseAllOf(Long userId) {
        missionUseCase.deleteAllByUser(userId);
    }
}

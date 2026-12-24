package com.moneyminder.domain.mission.challenge.application.port.in.dto.request;

import com.moneyminder.domain.mission.challenge.domain.MissionChange;
import com.moneyminder.domain.mission.challenge.domain.MissionGoal;
import com.moneyminder.domain.mission.challenge.domain.type.MissionPeriod;
import java.util.List;
import lombok.Builder;

@Builder
public record MissionServiceUpdateReq(
        Long missionId,
        Long userId,
        int target,
        MissionPeriod period,
        List<MissionGoal> goals
) {

    public MissionChange toChange() {
        return MissionChange.builder()
                .target(target)
                .period(period)
                .history(goals)
                .build();
    }
}

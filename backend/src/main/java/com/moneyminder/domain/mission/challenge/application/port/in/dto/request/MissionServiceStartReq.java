package com.moneyminder.domain.mission.challenge.application.port.in.dto.request;

import com.moneyminder.domain.mission.challenge.domain.Mission;
import com.moneyminder.domain.mission.challenge.domain.MissionChange;
import com.moneyminder.domain.mission.challenge.domain.MissionGoal;
import com.moneyminder.domain.mission.challenge.domain.type.MissionPeriod;
import java.time.LocalDate;
import java.util.List;
import lombok.Builder;

@Builder
public record MissionServiceStartReq(
        Long userId,
        String missionCode,
        int target,
        MissionPeriod period,
        LocalDate startedOn,
        List<MissionGoal> goals
) {

    public Mission toDomain(LocalDate today) {
        return Mission.start(userId, missionCode, toChange(), startedOn, today);
    }

    public MissionChange toChange() {
        return MissionChange.builder()
                .target(target)
                .period(period)
                .history(goals)
                .build();
    }
}

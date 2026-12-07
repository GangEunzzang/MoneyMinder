package com.moneyminder.domain.mission.application.port.in.dto.response;

import com.moneyminder.domain.mission.domain.Mission;
import com.moneyminder.domain.mission.domain.type.MissionPeriod;
import com.moneyminder.domain.mission.domain.type.MissionStatus;
import java.time.LocalDate;
import lombok.Builder;

@Builder
public record MissionRes(
        Long missionId,
        String missionCode,
        int target,
        MissionPeriod period,
        LocalDate startedOn,
        MissionStatus status,
        String currentPeriodKey
) {

    public static MissionRes from(Mission mission, LocalDate today) {
        return MissionRes.builder()
                .missionId(mission.getId())
                .missionCode(mission.getMissionCode())
                .target(mission.getTarget())
                .period(mission.getPeriod())
                .startedOn(mission.getStartedOn())
                .status(mission.getStatus())
                .currentPeriodKey(mission.periodKeyOf(today))
                .build();
    }
}

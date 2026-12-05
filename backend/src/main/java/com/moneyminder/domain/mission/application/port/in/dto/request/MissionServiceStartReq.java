package com.moneyminder.domain.mission.application.port.in.dto.request;

import com.moneyminder.domain.mission.domain.type.MissionPeriod;
import lombok.Builder;

@Builder
public record MissionServiceStartReq(
        Long userId,
        String missionCode,
        int target,
        MissionPeriod period
) {
}

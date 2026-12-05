package com.moneyminder.domain.mission.application.port.in.dto.request;

import com.moneyminder.domain.mission.domain.type.MissionPeriod;
import lombok.Builder;

@Builder
public record MissionServiceUpdateReq(
        Long missionId,
        Long userId,
        int target,
        MissionPeriod period
) {
}

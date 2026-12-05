package com.moneyminder.domain.mission.adapter.in.web.dto;

import com.moneyminder.domain.mission.application.port.in.dto.request.MissionServiceUpdateReq;
import com.moneyminder.domain.mission.domain.type.MissionPeriod;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotNull;
import lombok.Builder;

@Builder
public record MissionUpdateReq(

        @Min(1)
        int target,

        @NotNull
        MissionPeriod period
) {

    public MissionServiceUpdateReq toService(Long missionId, Long userId) {
        return MissionServiceUpdateReq.builder()
                .missionId(missionId)
                .userId(userId)
                .target(target)
                .period(period)
                .build();
    }
}

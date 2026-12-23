package com.moneyminder.domain.mission.challenge.adapter.in.web.dto;

import com.moneyminder.domain.mission.challenge.application.port.in.dto.request.MissionServiceUpdateReq;
import com.moneyminder.domain.mission.challenge.domain.Mission;
import com.moneyminder.domain.mission.challenge.domain.type.MissionPeriod;
import jakarta.validation.Valid;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;
import java.util.List;
import lombok.Builder;

@Builder
public record MissionUpdateReq(

        @Min(1)
        int target,

        @NotNull
        MissionPeriod period,

        @Valid
        @Size(max = Mission.MAX_GOALS)
        List<@NotNull MissionGoalReq> goals
) {

    public MissionServiceUpdateReq toService(Long missionId, Long userId) {
        return MissionServiceUpdateReq.builder()
                .missionId(missionId)
                .userId(userId)
                .target(target)
                .period(period)
                .goals(MissionGoalReq.toDomain(goals))
                .build();
    }
}

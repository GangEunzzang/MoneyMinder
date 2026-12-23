package com.moneyminder.domain.mission.challenge.adapter.in.web.dto;

import com.moneyminder.domain.mission.challenge.application.port.in.dto.request.MissionServiceStartReq;
import com.moneyminder.domain.mission.challenge.domain.Mission;
import com.moneyminder.domain.mission.challenge.domain.type.MissionPeriod;
import jakarta.validation.Valid;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;
import java.time.LocalDate;
import java.util.List;
import lombok.Builder;

@Builder
public record MissionStartReq(

        @NotBlank
        String missionCode,

        @Min(1)
        int target,

        @NotNull
        MissionPeriod period,

        LocalDate startedOn,

        @Valid
        @Size(max = Mission.MAX_GOALS)
        List<@NotNull MissionGoalReq> goals
) {

    public MissionServiceStartReq toService(Long userId) {
        return MissionServiceStartReq.builder()
                .userId(userId)
                .missionCode(missionCode)
                .target(target)
                .period(period)
                .startedOn(startedOn)
                .goals(MissionGoalReq.toDomain(goals))
                .build();
    }
}

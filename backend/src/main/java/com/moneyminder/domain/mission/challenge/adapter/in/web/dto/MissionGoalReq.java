package com.moneyminder.domain.mission.challenge.adapter.in.web.dto;

import com.moneyminder.domain.mission.challenge.domain.MissionGoal;
import com.moneyminder.domain.mission.challenge.domain.type.MissionPeriod;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotNull;
import java.time.LocalDate;
import java.util.List;
import lombok.Builder;

@Builder
public record MissionGoalReq(

        @NotNull
        LocalDate changedOn,

        @Min(1)
        int target,

        @NotNull
        MissionPeriod period
) {

    static List<MissionGoal> toDomain(List<MissionGoalReq> goals) {
        return goals == null ? List.of() : goals.stream()
                .map(goal -> new MissionGoal(goal.changedOn(), goal.target(), goal.period()))
                .toList();
    }
}

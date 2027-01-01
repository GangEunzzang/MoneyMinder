package com.moneyminder.domain.mission.challenge.application.port.in.dto.response;

import com.moneyminder.domain.mission.challenge.domain.Mission;
import com.moneyminder.domain.mission.challenge.domain.MissionGoal;
import com.moneyminder.domain.mission.challenge.domain.type.MissionPeriod;
import com.moneyminder.domain.mission.challenge.domain.type.MissionStatus;
import java.time.LocalDate;
import java.util.List;
import lombok.Builder;

@Builder
public record MissionRes(
        Long missionId,
        String missionCode,
        int target,
        MissionPeriod period,
        LocalDate startedOn,
        MissionStatus status,
        String currentPeriodKey,
        List<GoalRes> goals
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
                .goals(mission.getGoals().stream().map(GoalRes::from).toList())
                .build();
    }

    public record GoalRes(LocalDate changedOn, int target, MissionPeriod period) {

        static GoalRes from(MissionGoal goal) {
            return new GoalRes(goal.changedOn(), goal.target(), goal.period());
        }
    }
}

package com.moneyminder.domain.mission.challenge.domain;

import com.moneyminder.domain.mission.challenge.domain.type.MissionPeriod;
import java.time.LocalDate;

/**
 * 그날부터 적용된 목표. 끝난 회차는 그 회차가 끝날 때의 목표로 판정한다.
 */
public record MissionGoal(LocalDate changedOn, int target, MissionPeriod period) {

    boolean isSameGoal(int target, MissionPeriod period) {
        return this.target == target && this.period == period;
    }
}

package com.moneyminder.domain.mission.challenge.domain;

import com.moneyminder.domain.mission.challenge.domain.type.MissionPeriod;
import com.moneyminder.global.exception.BaseException;
import com.moneyminder.global.exception.ResultCode;
import java.time.LocalDate;
import org.springframework.util.Assert;

/**
 * 그날부터 적용된 목표. 끝난 회차는 그 회차가 끝날 때의 목표로 판정한다.
 */
public record MissionGoal(LocalDate changedOn, int target, MissionPeriod period) {

    public MissionGoal {
        Assert.notNull(changedOn, "changedOn must not be null");
        Assert.notNull(period, "period must not be null");

        if (target < 1) {
            throw new BaseException(ResultCode.MISSION_INVALID_TARGET);
        }
    }

    boolean isSameGoal(int target, MissionPeriod period) {
        return this.target == target && this.period == period;
    }
}

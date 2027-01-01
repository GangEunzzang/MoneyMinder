package com.moneyminder.domain.mission.challenge.domain;

import com.moneyminder.domain.mission.challenge.domain.type.MissionPeriod;
import java.util.List;
import lombok.Builder;

/**
 * @param history 끊긴 동안 기기에서 바꾼 목표들. 서버가 받은 날이 아니라 바꾼 날로 남긴다.
 */
@Builder
public record MissionChange(int target, MissionPeriod period, List<MissionGoal> history) {

    public MissionChange {
        history = history == null ? List.of() : List.copyOf(history);
    }
}

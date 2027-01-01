package com.moneyminder.domain.mission.challenge.application.port.in;

import com.moneyminder.domain.mission.challenge.application.port.in.dto.response.MissionRes;
import java.util.List;

public interface MissionQuery {

    List<MissionRes> getByUserId(Long userId);

    MissionRes getById(Long missionId, Long userId);
}

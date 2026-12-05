package com.moneyminder.domain.mission.application.port.in;

import com.moneyminder.domain.mission.application.port.in.dto.response.MissionServiceRes;
import java.util.List;

public interface MissionQuery {

    List<MissionServiceRes> getByUserId(Long userId);

    MissionServiceRes getById(Long missionId, Long userId);
}

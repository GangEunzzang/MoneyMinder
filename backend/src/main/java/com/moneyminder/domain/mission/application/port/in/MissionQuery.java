package com.moneyminder.domain.mission.application.port.in;

import com.moneyminder.domain.mission.application.port.in.dto.response.MissionServiceRes;
import java.util.List;

public interface MissionQuery {

    List<MissionServiceRes> getByUserEmail(String email);

    MissionServiceRes getById(Long missionId, String email);
}

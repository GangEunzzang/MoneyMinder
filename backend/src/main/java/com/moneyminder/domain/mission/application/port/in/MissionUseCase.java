package com.moneyminder.domain.mission.application.port.in;

import com.moneyminder.domain.mission.application.port.in.dto.request.MissionServiceStartReq;
import com.moneyminder.domain.mission.application.port.in.dto.request.MissionServiceUpdateReq;
import com.moneyminder.domain.mission.application.port.in.dto.response.MissionServiceRes;

public interface MissionUseCase {

    MissionServiceRes start(MissionServiceStartReq request);

    MissionServiceRes update(MissionServiceUpdateReq request);

    void stop(Long missionId, Long userId);

    void deleteAllByUser(Long userId);
}

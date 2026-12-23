package com.moneyminder.domain.mission.challenge.application.port.in;

import com.moneyminder.domain.mission.challenge.application.port.in.dto.request.MissionServiceStartReq;
import com.moneyminder.domain.mission.challenge.application.port.in.dto.request.MissionServiceUpdateReq;
import com.moneyminder.domain.mission.challenge.application.port.in.dto.request.MissionServiceWithdrawReq;
import com.moneyminder.domain.mission.challenge.application.port.in.dto.response.MissionRes;

public interface MissionUseCase {

    MissionRes start(MissionServiceStartReq request);

    MissionRes update(MissionServiceUpdateReq request);

    void stop(Long missionId, Long userId);

    void deleteAllByUser(MissionServiceWithdrawReq request);
}

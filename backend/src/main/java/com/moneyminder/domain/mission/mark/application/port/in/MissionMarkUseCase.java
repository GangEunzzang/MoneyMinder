package com.moneyminder.domain.mission.mark.application.port.in;

import com.moneyminder.domain.mission.mark.application.port.in.dto.request.MissionMarkServiceReq;
import com.moneyminder.domain.mission.mark.application.port.in.dto.request.MissionMarkServiceWithdrawReq;

public interface MissionMarkUseCase {

    void add(MissionMarkServiceReq request);

    void remove(MissionMarkServiceReq request);

    void deleteAllByUser(MissionMarkServiceWithdrawReq request);
}

package com.moneyminder.domain.mission.mark.application.port.in;

import com.moneyminder.domain.mission.mark.application.port.in.dto.response.MissionMarkRes;
import java.util.List;

public interface MissionMarkQuery {

    List<MissionMarkRes> getByUserId(Long userId);
}

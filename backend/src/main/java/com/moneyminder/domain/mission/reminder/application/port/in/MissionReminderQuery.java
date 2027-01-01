package com.moneyminder.domain.mission.reminder.application.port.in;

import com.moneyminder.domain.mission.reminder.application.port.in.dto.response.MissionReminderRes;
import java.util.Optional;

public interface MissionReminderQuery {

    Optional<MissionReminderRes> findByUserId(Long userId);
}

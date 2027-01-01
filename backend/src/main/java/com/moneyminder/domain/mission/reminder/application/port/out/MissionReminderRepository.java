package com.moneyminder.domain.mission.reminder.application.port.out;

import com.moneyminder.domain.mission.reminder.domain.MissionReminder;
import java.util.Optional;

public interface MissionReminderRepository {

    MissionReminder save(MissionReminder reminder);

    Optional<MissionReminder> findByUserId(Long userId);

    void deleteAllByUserId(Long userId);
}

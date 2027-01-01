package com.moneyminder.domain.mission.reminder.application.port.in;

import com.moneyminder.domain.mission.reminder.application.port.in.dto.request.MissionReminderServiceSaveReq;
import com.moneyminder.domain.mission.reminder.application.port.in.dto.request.MissionReminderServiceWithdrawReq;
import com.moneyminder.domain.mission.reminder.application.port.in.dto.response.MissionReminderRes;

public interface MissionReminderUseCase {

    MissionReminderRes save(MissionReminderServiceSaveReq request);

    void deleteAllByUser(MissionReminderServiceWithdrawReq request);
}

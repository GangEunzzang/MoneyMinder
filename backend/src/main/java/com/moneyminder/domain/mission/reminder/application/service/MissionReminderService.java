package com.moneyminder.domain.mission.reminder.application.service;

import com.moneyminder.domain.mission.reminder.application.port.in.MissionReminderQuery;
import com.moneyminder.domain.mission.reminder.application.port.in.MissionReminderUseCase;
import com.moneyminder.domain.mission.reminder.application.port.in.dto.request.MissionReminderServiceSaveReq;
import com.moneyminder.domain.mission.reminder.application.port.in.dto.request.MissionReminderServiceWithdrawReq;
import com.moneyminder.domain.mission.reminder.application.port.in.dto.response.MissionReminderRes;
import com.moneyminder.domain.mission.reminder.application.port.out.MissionReminderRepository;
import com.moneyminder.domain.mission.reminder.domain.MissionReminder;
import java.util.Optional;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Slf4j
@RequiredArgsConstructor
@Service
public class MissionReminderService implements MissionReminderUseCase, MissionReminderQuery {

    private final MissionReminderRepository missionReminderRepository;

    @Override
    @Transactional
    public MissionReminderRes save(MissionReminderServiceSaveReq request) {
        MissionReminder reminder = missionReminderRepository.findByUserId(request.userId())
                .map(found -> {
                    found.changeHour(request.remindHour());
                    return found;
                })
                .orElseGet(() -> MissionReminder.create(request.userId(), request.remindHour()));

        return MissionReminderRes.from(missionReminderRepository.save(reminder));
    }

    @Override
    @Transactional(readOnly = true)
    public Optional<MissionReminderRes> findByUserId(Long userId) {
        return missionReminderRepository.findByUserId(userId).map(MissionReminderRes::from);
    }

    @Override
    @Transactional
    public void deleteAllByUser(MissionReminderServiceWithdrawReq request) {
        missionReminderRepository.deleteAllByUserId(request.userId());
    }
}

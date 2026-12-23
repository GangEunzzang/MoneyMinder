package com.moneyminder.domain.mission.reminder.adapter.in.web;

import com.moneyminder.domain.mission.reminder.adapter.in.web.dto.MissionReminderSaveReq;
import com.moneyminder.domain.mission.reminder.application.port.in.MissionReminderQuery;
import com.moneyminder.domain.mission.reminder.application.port.in.MissionReminderUseCase;
import com.moneyminder.domain.mission.reminder.application.port.in.dto.response.MissionReminderRes;
import com.moneyminder.global.annotation.CurrentUserId;
import com.moneyminder.global.response.DataResponse;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

@Slf4j
@RequiredArgsConstructor
@RequestMapping("/api/v1/mission-reminders")
@RestController
public class MissionReminderController {

    private final MissionReminderUseCase missionReminderUseCase;
    private final MissionReminderQuery missionReminderQuery;

    @GetMapping
    public DataResponse<MissionReminderRes> getMine(@CurrentUserId Long userId) {
        return DataResponse.of(missionReminderQuery.findByUserId(userId).orElse(null));
    }

    @PutMapping
    public DataResponse<MissionReminderRes> save(@CurrentUserId Long userId,
            @Valid @RequestBody MissionReminderSaveReq request) {
        return DataResponse.of(missionReminderUseCase.save(request.toService(userId)));
    }
}

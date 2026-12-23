package com.moneyminder.domain.mission.challenge.application.service;

import com.moneyminder.domain.mission.challenge.application.port.in.MissionQuery;
import com.moneyminder.domain.mission.challenge.application.port.in.MissionUseCase;
import com.moneyminder.domain.mission.challenge.application.port.in.dto.request.MissionServiceStartReq;
import com.moneyminder.domain.mission.challenge.application.port.in.dto.request.MissionServiceUpdateReq;
import com.moneyminder.domain.mission.challenge.application.port.in.dto.request.MissionServiceWithdrawReq;
import com.moneyminder.domain.mission.challenge.application.port.in.dto.response.MissionRes;
import com.moneyminder.domain.mission.challenge.application.port.out.MissionRepository;
import com.moneyminder.domain.mission.challenge.domain.Mission;
import com.moneyminder.global.exception.BaseException;
import com.moneyminder.global.exception.ResultCode;
import java.time.Clock;
import java.time.LocalDate;
import java.util.List;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Slf4j
@RequiredArgsConstructor
@Service
public class MissionService implements MissionUseCase, MissionQuery {

    private final MissionRepository missionRepository;
    private final Clock clock;

    /**
     * 같은 미션을 두 번 시작하면 진행 상태가 갈린다. 멈춰 둔 것이 있으면 다시 켠다.
     */
    @Override
    @Transactional
    public MissionRes start(MissionServiceStartReq request) {
        LocalDate today = today();
        LocalDate startedOn = startedOn(request, today);

        Mission mission = missionRepository
                .findByUserIdAndMissionCode(request.userId(), request.missionCode())
                .map(existing -> restart(existing, request, startedOn))
                .orElseGet(() -> Mission.start(request.userId(), request.missionCode(), request.target(),
                        request.period(), startedOn));
        mission.changeGoal(request.target(), request.period(), request.goals(), today);

        return MissionRes.from(missionRepository.save(mission), today);
    }

    @Override
    @Transactional
    public MissionRes update(MissionServiceUpdateReq request) {
        Mission mission = missionRepository.getById(request.missionId());

        mission.validateOwner(request.userId());
        mission.changeGoal(request.target(), request.period(), request.goals(), today());

        missionRepository.save(mission);

        return MissionRes.from(mission, today());
    }

    @Override
    @Transactional
    public void stop(Long missionId, Long userId) {
        Mission mission = missionRepository.getById(missionId);

        mission.validateOwner(userId);
        mission.stop();

        missionRepository.save(mission);
    }

    @Override
    @Transactional(readOnly = true)
    public List<MissionRes> getByUserId(Long userId) {
        LocalDate today = today();

        return missionRepository.findByUserId(userId).stream()
                .map(mission -> MissionRes.from(mission, today))
                .toList();
    }

    @Override
    @Transactional(readOnly = true)
    public MissionRes getById(Long missionId, Long userId) {
        Mission mission = missionRepository.getById(missionId);

        mission.validateOwner(userId);

        return MissionRes.from(mission, today());
    }

    private Mission restart(Mission existing, MissionServiceStartReq request, LocalDate startedOn) {
        if (existing.isActive()) {
            throw new BaseException(ResultCode.MISSION_ALREADY_STARTED);
        }

        existing.restart(request.target(), request.period(), startedOn);

        return existing;
    }

    private LocalDate startedOn(MissionServiceStartReq request, LocalDate today) {
        if (request.startedOn() == null) {
            return today;
        }

        if (request.startedOn().isAfter(today)) {
            throw new BaseException(ResultCode.MISSION_INVALID_STARTED_ON);
        }

        return request.startedOn();
    }

    private LocalDate today() {
        return LocalDate.now(clock);
    }

    @Transactional
    @Override
    public void deleteAllByUser(MissionServiceWithdrawReq request) {
        missionRepository.deleteAllByUserId(request.userId());
    }
}

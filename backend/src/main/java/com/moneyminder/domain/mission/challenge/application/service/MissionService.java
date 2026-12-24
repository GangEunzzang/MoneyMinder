package com.moneyminder.domain.mission.challenge.application.service;

import com.moneyminder.domain.mission.challenge.application.port.in.MissionQuery;
import com.moneyminder.domain.mission.challenge.application.port.in.MissionUseCase;
import com.moneyminder.domain.mission.challenge.application.port.in.dto.request.MissionServiceStartReq;
import com.moneyminder.domain.mission.challenge.application.port.in.dto.request.MissionServiceUpdateReq;
import com.moneyminder.domain.mission.challenge.application.port.in.dto.request.MissionServiceWithdrawReq;
import com.moneyminder.domain.mission.challenge.application.port.in.dto.response.MissionRes;
import com.moneyminder.domain.mission.challenge.application.port.out.MissionRepository;
import com.moneyminder.domain.mission.challenge.domain.Mission;
import java.time.Clock;
import java.time.LocalDate;
import java.util.List;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Isolation;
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
    // 기본 격리에서는 없는 행을 잠글 때 그 자리 전체가 잠겨, 처음 시작하는 다른 사람과 교착에 빠진다
    @Override
    @Transactional(isolation = Isolation.READ_COMMITTED)
    public MissionRes start(MissionServiceStartReq request) {
        LocalDate today = today();

        Mission mission = missionRepository
                .findByUserIdAndMissionCodeForUpdate(request.userId(), request.missionCode())
                .map(existing -> {
                    existing.restart(request.toChange(), request.startedOn(), today);
                    return existing;
                })
                .orElseGet(() -> request.toDomain(today));

        return MissionRes.from(missionRepository.save(mission), today);
    }

    @Override
    @Transactional
    public MissionRes update(MissionServiceUpdateReq request) {
        LocalDate today = today();
        Mission mission = missionRepository.getByIdForUpdate(request.missionId());

        mission.validateOwner(request.userId());
        mission.changeGoal(request.toChange(), today);

        return MissionRes.from(missionRepository.save(mission), today);
    }

    @Override
    @Transactional
    public void stop(Long missionId, Long userId) {
        Mission mission = missionRepository.getByIdForUpdate(missionId);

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

    private LocalDate today() {
        return LocalDate.now(clock);
    }

    @Transactional
    @Override
    public void deleteAllByUser(MissionServiceWithdrawReq request) {
        missionRepository.deleteAllByUserId(request.userId());
    }
}

package com.moneyminder.domain.mission.challenge.application.port.out;

import com.moneyminder.domain.mission.challenge.domain.Mission;
import java.util.List;
import java.util.Optional;

public interface MissionRepository {

    Mission save(Mission mission);

    Mission getById(Long id);

    Mission getByIdForUpdate(Long id);

    List<Mission> findByUserId(Long userId);

    Optional<Mission> findByUserIdAndMissionCodeForUpdate(Long userId, String missionCode);

    void deleteAllByUserId(Long userId);
}

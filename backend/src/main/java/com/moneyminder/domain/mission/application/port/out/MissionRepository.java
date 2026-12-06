package com.moneyminder.domain.mission.application.port.out;

import com.moneyminder.domain.mission.domain.Mission;
import java.util.List;
import java.util.Optional;

public interface MissionRepository {

    Mission save(Mission mission);

    void delete(Mission mission);

    void deleteAllInBatch();

    Mission getById(Long id);

    Optional<Mission> findById(Long id);

    List<Mission> findByUserId(Long userId);

    Optional<Mission> findByUserIdAndMissionCode(Long userId, String missionCode);

    void deleteAllByUserId(Long userId);
}

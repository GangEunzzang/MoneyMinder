package com.moneyminder.domain.mission.challenge.adapter.out.persistence.repository;

import com.moneyminder.domain.mission.challenge.adapter.out.persistence.entity.MissionEntity;
import com.moneyminder.domain.mission.challenge.application.port.out.MissionRepository;
import com.moneyminder.domain.mission.challenge.domain.Mission;
import com.moneyminder.global.exception.BaseException;
import com.moneyminder.global.exception.ResultCode;
import java.util.List;
import java.util.Optional;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Repository;

@RequiredArgsConstructor
@Repository
public class MissionRepositoryImpl implements MissionRepository {

    private final MissionJpaRepository jpaRepository;

    @Override
    public Mission save(Mission mission) {
        return jpaRepository.save(MissionEntity.from(mission)).toDomain();
    }

    @Override
    public Mission getById(Long id) {
        return found(jpaRepository.findById(id));
    }

    @Override
    public Mission getByIdForUpdate(Long id) {
        return found(jpaRepository.findByIdForUpdate(id));
    }

    @Override
    public List<Mission> findByUserId(Long userId) {
        return jpaRepository.findByUserIdOrderByIdAsc(userId).stream()
                .map(MissionEntity::toDomain)
                .toList();
    }

    @Override
    public Optional<Mission> findByUserIdAndMissionCodeForUpdate(Long userId, String missionCode) {
        return jpaRepository.findByUserIdAndMissionCodeForUpdate(userId, missionCode).map(MissionEntity::toDomain);
    }

    @Override
    public void deleteAllByUserId(Long userId) {
        jpaRepository.deleteAllByUserId(userId);
    }

    private Mission found(Optional<MissionEntity> entity) {
        return entity.map(MissionEntity::toDomain)
                .orElseThrow(() -> new BaseException(ResultCode.MISSION_NOT_FOUND));
    }
}

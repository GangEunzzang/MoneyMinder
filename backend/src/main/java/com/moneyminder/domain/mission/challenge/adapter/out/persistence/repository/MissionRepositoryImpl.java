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
    public void delete(Mission mission) {
        jpaRepository.delete(MissionEntity.from(mission));
    }

    @Override
    public void deleteAllInBatch() {
        jpaRepository.deleteAllInBatch();
    }

    @Override
    public Mission getById(Long id) {
        return findById(id).orElseThrow(() -> new BaseException(ResultCode.MISSION_NOT_FOUND));
    }

    @Override
    public Optional<Mission> findById(Long id) {
        return jpaRepository.findById(id).map(MissionEntity::toDomain);
    }

    @Override
    public List<Mission> findByUserId(Long userId) {
        return jpaRepository.findByUserIdOrderByIdAsc(userId).stream()
                .map(MissionEntity::toDomain)
                .toList();
    }

    @Override
    public Optional<Mission> findByUserIdAndMissionCode(Long userId, String missionCode) {
        return jpaRepository.findByUserIdAndMissionCode(userId, missionCode).map(MissionEntity::toDomain);
    }

    @Override
    public void deleteAllByUserId(Long userId) {
        jpaRepository.deleteAllByUserId(userId);
    }
}

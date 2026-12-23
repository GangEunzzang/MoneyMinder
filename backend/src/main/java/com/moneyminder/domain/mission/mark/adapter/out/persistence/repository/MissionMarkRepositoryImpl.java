package com.moneyminder.domain.mission.mark.adapter.out.persistence.repository;

import com.moneyminder.domain.mission.mark.adapter.out.persistence.entity.MissionMarkEntity;
import com.moneyminder.domain.mission.mark.application.port.out.MissionMarkRepository;
import com.moneyminder.domain.mission.mark.domain.MissionMark;
import com.moneyminder.domain.mission.mark.domain.type.MarkKind;
import java.util.List;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Repository;

@RequiredArgsConstructor
@Repository
public class MissionMarkRepositoryImpl implements MissionMarkRepository {

    private final MissionMarkJpaRepository jpaRepository;

    @Override
    public MissionMark save(MissionMark mark) {
        return jpaRepository.save(MissionMarkEntity.from(mark)).toDomain();
    }

    @Override
    public boolean exists(Long userId, MarkKind kind, String key) {
        return jpaRepository.existsByUserIdAndKindAndMarkKey(userId, kind, key);
    }

    @Override
    public List<MissionMark> findByUserId(Long userId) {
        return jpaRepository.findByUserIdOrderByIdAsc(userId).stream()
                .map(MissionMarkEntity::toDomain)
                .toList();
    }

    @Override
    public void delete(Long userId, MarkKind kind, String key) {
        jpaRepository.deleteByUserIdAndKindAndMarkKey(userId, kind, key);
    }

    @Override
    public void deleteAllByUserId(Long userId) {
        jpaRepository.deleteAllByUserId(userId);
    }
}

package com.moneyminder.domain.mission.challenge.adapter.out.persistence.repository;

import com.moneyminder.domain.mission.challenge.adapter.out.persistence.entity.MissionEntity;
import java.util.List;
import java.util.Optional;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

public interface MissionJpaRepository extends JpaRepository<MissionEntity, Long> {

    List<MissionEntity> findByUserIdOrderByIdAsc(Long userId);

    Optional<MissionEntity> findByUserIdAndMissionCode(Long userId, String missionCode);

    @Modifying(flushAutomatically = true, clearAutomatically = true)
    @Query(value = "delete from mission where user_id = :userId", nativeQuery = true)
    void deleteAllByUserId(@Param("userId") Long userId);
}

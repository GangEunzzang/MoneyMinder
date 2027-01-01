package com.moneyminder.domain.mission.challenge.adapter.out.persistence.repository;

import com.moneyminder.domain.mission.challenge.adapter.out.persistence.entity.MissionEntity;
import jakarta.persistence.LockModeType;
import java.util.List;
import java.util.Optional;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Lock;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

public interface MissionJpaRepository extends JpaRepository<MissionEntity, Long> {

    List<MissionEntity> findByUserIdOrderByIdAsc(Long userId);

    @Lock(LockModeType.PESSIMISTIC_WRITE)
    @Query("select m from MissionEntity m where m.id = :id")
    Optional<MissionEntity> findByIdForUpdate(@Param("id") Long id);

    @Lock(LockModeType.PESSIMISTIC_WRITE)
    @Query("select m from MissionEntity m where m.userId = :userId and m.missionCode = :missionCode")
    Optional<MissionEntity> findByUserIdAndMissionCodeForUpdate(@Param("userId") Long userId,
            @Param("missionCode") String missionCode);

    @Modifying(flushAutomatically = true, clearAutomatically = true)
    @Query(value = "delete from mission where user_id = :userId", nativeQuery = true)
    void deleteAllByUserId(@Param("userId") Long userId);
}

package com.moneyminder.domain.mission.mark.adapter.out.persistence.repository;

import com.moneyminder.domain.mission.mark.adapter.out.persistence.entity.MissionMarkEntity;
import com.moneyminder.domain.mission.mark.domain.type.MarkKind;
import java.util.List;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

public interface MissionMarkJpaRepository extends JpaRepository<MissionMarkEntity, Long> {

    List<MissionMarkEntity> findByUserIdOrderByIdAsc(Long userId);

    boolean existsByUserIdAndKindAndMarkKey(Long userId, MarkKind kind, String markKey);

    void deleteByUserIdAndKindAndMarkKey(Long userId, MarkKind kind, String markKey);

    @Modifying(flushAutomatically = true, clearAutomatically = true)
    @Query(value = "delete from mission_mark where user_id = :userId", nativeQuery = true)
    void deleteAllByUserId(@Param("userId") Long userId);
}

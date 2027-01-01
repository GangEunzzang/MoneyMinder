package com.moneyminder.domain.mission.reminder.adapter.out.persistence.repository;

import com.moneyminder.domain.mission.reminder.adapter.out.persistence.entity.MissionReminderEntity;
import java.util.Optional;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

public interface MissionReminderJpaRepository extends JpaRepository<MissionReminderEntity, Long> {

    Optional<MissionReminderEntity> findByUserId(Long userId);

    @Modifying(flushAutomatically = true, clearAutomatically = true)
    @Query(value = "delete from mission_reminder where user_id = :userId", nativeQuery = true)
    void deleteAllByUserId(@Param("userId") Long userId);
}

package com.moneyminder.domain.mission.reminder.adapter.out.persistence.repository;

import com.moneyminder.domain.mission.reminder.adapter.out.persistence.entity.MissionReminderEntity;
import com.moneyminder.domain.mission.reminder.application.port.out.MissionReminderRepository;
import com.moneyminder.domain.mission.reminder.domain.MissionReminder;
import java.util.Optional;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Repository;

@RequiredArgsConstructor
@Repository
public class MissionReminderRepositoryImpl implements MissionReminderRepository {

    private final MissionReminderJpaRepository jpaRepository;

    @Override
    public MissionReminder save(MissionReminder reminder) {
        return jpaRepository.save(MissionReminderEntity.from(reminder)).toDomain();
    }

    @Override
    public Optional<MissionReminder> findByUserId(Long userId) {
        return jpaRepository.findByUserId(userId).map(MissionReminderEntity::toDomain);
    }

    @Override
    public void deleteAllByUserId(Long userId) {
        jpaRepository.deleteAllByUserId(userId);
    }
}

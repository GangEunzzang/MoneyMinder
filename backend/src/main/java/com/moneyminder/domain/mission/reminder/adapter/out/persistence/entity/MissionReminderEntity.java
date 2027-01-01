package com.moneyminder.domain.mission.reminder.adapter.out.persistence.entity;

import com.moneyminder.domain.mission.reminder.domain.MissionReminder;
import com.moneyminder.global.base.BaseTimeEntity;
import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.Table;
import jakarta.persistence.UniqueConstraint;
import lombok.AccessLevel;
import lombok.Builder;
import lombok.Getter;
import lombok.NoArgsConstructor;
import org.hibernate.annotations.Comment;

@Getter
@NoArgsConstructor(access = AccessLevel.PROTECTED)
@Entity
@Table(name = "mission_reminder", uniqueConstraints = {
        @UniqueConstraint(name = "uk_mission_reminder_user_id", columnNames = {"user_id"})
})
public class MissionReminderEntity extends BaseTimeEntity {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    @Comment("미션 리마인더 고유 식별자")
    private Long id;

    @Column(nullable = false)
    @Comment("유저 식별자")
    private Long userId;

    @Comment("알릴 시각 (0~23)")
    private int remindHour;

    @Builder
    private MissionReminderEntity(Long id, Long userId, int remindHour) {
        this.id = id;
        this.userId = userId;
        this.remindHour = remindHour;
    }

    public static MissionReminderEntity from(MissionReminder reminder) {
        return MissionReminderEntity.builder()
                .id(reminder.getId())
                .userId(reminder.getUserId())
                .remindHour(reminder.getRemindHour())
                .build();
    }

    public MissionReminder toDomain() {
        return MissionReminder.builder()
                .id(id)
                .userId(userId)
                .remindHour(remindHour)
                .build();
    }
}

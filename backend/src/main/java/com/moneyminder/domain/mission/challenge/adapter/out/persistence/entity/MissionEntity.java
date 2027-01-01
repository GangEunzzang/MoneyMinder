package com.moneyminder.domain.mission.challenge.adapter.out.persistence.entity;

import com.moneyminder.domain.mission.challenge.adapter.out.persistence.converter.MissionGoalsConverter;
import com.moneyminder.domain.mission.challenge.domain.Mission;
import com.moneyminder.domain.mission.challenge.domain.MissionGoal;
import com.moneyminder.domain.mission.challenge.domain.type.MissionPeriod;
import com.moneyminder.domain.mission.challenge.domain.type.MissionStatus;
import com.moneyminder.global.base.BaseTimeEntity;
import jakarta.persistence.Column;
import jakarta.persistence.Convert;
import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.Index;
import jakarta.persistence.Table;
import jakarta.persistence.UniqueConstraint;
import java.time.LocalDate;
import java.util.List;
import lombok.AccessLevel;
import lombok.Builder;
import lombok.Getter;
import lombok.NoArgsConstructor;
import org.hibernate.annotations.Comment;

@Getter
@NoArgsConstructor(access = AccessLevel.PROTECTED)
@Entity
@Table(name = "mission", indexes = {
        @Index(name = "idx_mission_user_id", columnList = "user_id")
}, uniqueConstraints = {
        @UniqueConstraint(name = "uk_mission_user_code", columnNames = {"user_id", "mission_code"})
})
public class MissionEntity extends BaseTimeEntity {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    @Comment("미션 고유 식별자")
    private Long id;

    @Column(nullable = false)
    @Comment("유저 식별자")
    private Long userId;

    @Column(nullable = false, length = 30)
    @Comment("미션 종류 (앱이 가진 스펙의 식별자)")
    private String missionCode;

    @Comment("목표치. 단위는 미션 종류가 정한다")
    private int target;

    @Enumerated(EnumType.STRING)
    @Column(nullable = false, length = 10)
    @Comment("회차 단위 (WEEK, MONTH, FOREVER)")
    private MissionPeriod period;

    @Comment("시작일")
    private LocalDate startedOn;

    @Enumerated(EnumType.STRING)
    @Column(nullable = false, length = 10)
    @Comment("진행 상태 (ACTIVE, STOPPED)")
    private MissionStatus status;

    @Convert(converter = MissionGoalsConverter.class)
    @Column(columnDefinition = "text")
    @Comment("목표가 바뀐 날과 그때의 목표 (JSON). 끝난 회차를 그때 목표로 판정한다")
    private List<MissionGoal> goals;

    @Builder
    private MissionEntity(Long id, Long userId, String missionCode, int target, MissionPeriod period,
            LocalDate startedOn, MissionStatus status, List<MissionGoal> goals) {
        this.id = id;
        this.userId = userId;
        this.missionCode = missionCode;
        this.target = target;
        this.period = period;
        this.startedOn = startedOn;
        this.status = status;
        this.goals = goals;
    }

    public static MissionEntity from(Mission mission) {
        return MissionEntity.builder()
                .id(mission.getId())
                .userId(mission.getUserId())
                .missionCode(mission.getMissionCode())
                .target(mission.getTarget())
                .period(mission.getPeriod())
                .startedOn(mission.getStartedOn())
                .status(mission.getStatus())
                .goals(mission.getGoals())
                .build();
    }

    public Mission toDomain() {
        return Mission.builder()
                .id(id)
                .userId(userId)
                .missionCode(missionCode)
                .target(target)
                .period(period)
                .startedOn(startedOn)
                .status(status)
                .goals(goals)
                .build();
    }
}

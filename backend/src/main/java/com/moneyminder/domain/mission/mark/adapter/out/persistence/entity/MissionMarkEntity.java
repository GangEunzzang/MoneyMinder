package com.moneyminder.domain.mission.mark.adapter.out.persistence.entity;

import com.moneyminder.domain.mission.mark.domain.MissionMark;
import com.moneyminder.domain.mission.mark.domain.type.MarkKind;
import com.moneyminder.global.base.BaseCreateTimeEntity;
import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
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
@Table(name = "mission_mark", uniqueConstraints = {
        @UniqueConstraint(name = "uk_mission_mark_user_kind_key", columnNames = {"user_id", "kind", "mark_key"})
})
public class MissionMarkEntity extends BaseCreateTimeEntity {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    @Comment("미션 표시 고유 식별자")
    private Long id;

    @Column(nullable = false)
    @Comment("유저 식별자")
    private Long userId;

    @Enumerated(EnumType.STRING)
    @Column(nullable = false, length = 20)
    @Comment("표시 종류 (CONFIRMED_DAY, CELEBRATION, BADGE)")
    private MarkKind kind;

    @Column(nullable = false, length = 60)
    @Comment("확인한 날 · 미션코드:회차 · 배지 코드")
    private String markKey;

    @Builder
    private MissionMarkEntity(Long id, Long userId, MarkKind kind, String markKey) {
        this.id = id;
        this.userId = userId;
        this.kind = kind;
        this.markKey = markKey;
    }

    public static MissionMarkEntity from(MissionMark mark) {
        return MissionMarkEntity.builder()
                .id(mark.getId())
                .userId(mark.getUserId())
                .kind(mark.getKind())
                .markKey(mark.getKey())
                .build();
    }

    public MissionMark toDomain() {
        return MissionMark.builder()
                .id(id)
                .userId(userId)
                .kind(kind)
                .key(markKey)
                .build();
    }
}

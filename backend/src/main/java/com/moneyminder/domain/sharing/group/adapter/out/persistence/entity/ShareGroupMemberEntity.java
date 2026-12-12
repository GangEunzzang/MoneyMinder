package com.moneyminder.domain.sharing.group.adapter.out.persistence.entity;

import com.moneyminder.domain.sharing.group.domain.ShareGroupMember;
import com.moneyminder.domain.sharing.group.domain.type.ShareGroupRole;
import com.moneyminder.global.base.BaseTimeEntity;
import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.Index;
import jakarta.persistence.Table;
import jakarta.persistence.UniqueConstraint;
import java.time.LocalDateTime;
import lombok.AccessLevel;
import lombok.Builder;
import lombok.Getter;
import lombok.NoArgsConstructor;
import org.hibernate.annotations.Comment;

@Getter
@NoArgsConstructor(access = AccessLevel.PROTECTED)
@Entity
@Table(name = "share_group_member", indexes = {
        @Index(name = "idx_share_group_member_user_id", columnList = "user_id")
}, uniqueConstraints = {
        @UniqueConstraint(name = "uk_share_group_member_group_user", columnNames = {"group_id", "user_id"})
})
public class ShareGroupMemberEntity extends BaseTimeEntity {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    @Comment("그룹 멤버 고유 식별자")
    private Long id;

    @Column(nullable = false)
    @Comment("공유 그룹 식별자")
    private Long groupId;

    @Column(nullable = false)
    @Comment("사용자 식별자")
    private Long userId;

    @Enumerated(EnumType.STRING)
    @Column(nullable = false, length = 10)
    @Comment("역할 (ADMIN, MEMBER)")
    private ShareGroupRole role;

    @Column(nullable = false)
    @Comment("들어온 시각. 관리자를 넘겨받을 순서다")
    private LocalDateTime joinedAt;

    @Builder
    private ShareGroupMemberEntity(Long id, Long groupId, Long userId, ShareGroupRole role, LocalDateTime joinedAt) {
        this.id = id;
        this.groupId = groupId;
        this.userId = userId;
        this.role = role;
        this.joinedAt = joinedAt;
    }

    public static ShareGroupMemberEntity from(ShareGroupMember member, Long groupId) {
        return ShareGroupMemberEntity.builder()
                .id(member.getId())
                .groupId(groupId)
                .userId(member.getUserId())
                .role(member.getRole())
                .joinedAt(member.getJoinedAt())
                .build();
    }

    public void changeRole(ShareGroupRole role) {
        this.role = role;
    }

    public ShareGroupMember toDomain() {
        return ShareGroupMember.builder()
                .id(id)
                .userId(userId)
                .role(role)
                .joinedAt(joinedAt)
                .build();
    }
}

package com.moneyminder.domain.sharing.group.adapter.out.persistence.entity;

import com.moneyminder.domain.sharing.group.domain.ShareGroupInvite;
import com.moneyminder.global.base.BaseTimeEntity;
import jakarta.persistence.Column;
import jakarta.persistence.Entity;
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
import org.hibernate.annotations.ColumnDefault;
import org.hibernate.annotations.Comment;

@Getter
@NoArgsConstructor(access = AccessLevel.PROTECTED)
@Entity
@Table(name = "share_group_invite", indexes = {
        @Index(name = "idx_share_group_invite_group_id", columnList = "group_id")
}, uniqueConstraints = {
        @UniqueConstraint(name = "uk_share_group_invite_token_hash", columnNames = "token_hash")
})
public class ShareGroupInviteEntity extends BaseTimeEntity {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    @Comment("초대 링크 고유 식별자")
    private Long id;

    @Column(nullable = false)
    @Comment("공유 그룹 식별자")
    private Long groupId;

    @Column(nullable = false, length = 64)
    @Comment("초대 토큰의 SHA-256 (hex). 원문은 저장하지 않는다")
    private String tokenHash;

    @Column(nullable = false)
    @Comment("만든 관리자 식별자")
    private Long createdBy;

    @Column(nullable = false)
    @Comment("만료 시각 (만든 뒤 72시간)")
    private LocalDateTime expiresAt;

    @Column(nullable = false)
    @ColumnDefault("false")
    @Comment("관리자가 끊었는지")
    private Boolean revoked = Boolean.FALSE;

    @Builder
    private ShareGroupInviteEntity(Long id, Long groupId, String tokenHash, Long createdBy, LocalDateTime expiresAt,
            boolean revoked) {
        this.id = id;
        this.groupId = groupId;
        this.tokenHash = tokenHash;
        this.createdBy = createdBy;
        this.expiresAt = expiresAt;
        this.revoked = revoked;
    }

    public static ShareGroupInviteEntity from(ShareGroupInvite invite) {
        return ShareGroupInviteEntity.builder()
                .id(invite.getId())
                .groupId(invite.getGroupId())
                .tokenHash(invite.getTokenHash())
                .createdBy(invite.getCreatedBy())
                .expiresAt(invite.getExpiresAt())
                .revoked(invite.isRevoked())
                .build();
    }

    public ShareGroupInvite toDomain() {
        return ShareGroupInvite.builder()
                .id(id)
                .groupId(groupId)
                .tokenHash(tokenHash)
                .createdBy(createdBy)
                .expiresAt(expiresAt)
                .revoked(revoked)
                .build();
    }
}

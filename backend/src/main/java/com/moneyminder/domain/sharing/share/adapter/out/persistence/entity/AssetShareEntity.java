package com.moneyminder.domain.sharing.share.adapter.out.persistence.entity;

import com.moneyminder.domain.sharing.share.domain.AssetShare;
import com.moneyminder.global.base.BaseCreateTimeEntity;
import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.Index;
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
@Table(name = "asset_share", indexes = {
        @Index(name = "idx_asset_share_group_user", columnList = "group_id, user_id"),
        @Index(name = "idx_asset_share_user", columnList = "user_id")
}, uniqueConstraints = {
        @UniqueConstraint(name = "uk_asset_share_asset_group", columnNames = {"asset_id", "group_id"})
})
public class AssetShareEntity extends BaseCreateTimeEntity {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    @Comment("자산 공유 고유 식별자")
    private Long id;

    @Column(nullable = false)
    @Comment("공유한 자산 식별자")
    private Long assetId;

    @Column(nullable = false)
    @Comment("공유 그룹 식별자")
    private Long groupId;

    @Column(nullable = false)
    @Comment("자산 주인 식별자")
    private Long userId;

    @Builder
    private AssetShareEntity(Long id, Long assetId, Long groupId, Long userId) {
        this.id = id;
        this.assetId = assetId;
        this.groupId = groupId;
        this.userId = userId;
    }

    public static AssetShareEntity from(AssetShare share) {
        return AssetShareEntity.builder()
                .id(share.getId())
                .assetId(share.getAssetId())
                .groupId(share.getGroupId())
                .userId(share.getUserId())
                .build();
    }

    public AssetShare toDomain() {
        return AssetShare.builder()
                .id(id)
                .assetId(assetId)
                .groupId(groupId)
                .userId(userId)
                .build();
    }
}

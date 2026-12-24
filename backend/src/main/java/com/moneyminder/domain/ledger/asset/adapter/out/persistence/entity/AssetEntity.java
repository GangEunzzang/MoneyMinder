package com.moneyminder.domain.ledger.asset.adapter.out.persistence.entity;

import com.moneyminder.domain.ledger.asset.domain.Asset;
import com.moneyminder.domain.ledger.asset.domain.type.AssetKind;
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
import java.math.BigInteger;
import java.time.LocalDate;
import lombok.AccessLevel;
import lombok.Builder;
import lombok.Getter;
import lombok.NoArgsConstructor;
import org.hibernate.annotations.ColumnDefault;
import org.hibernate.annotations.Comment;
import org.hibernate.annotations.DynamicUpdate;
import org.hibernate.annotations.SQLDelete;
import org.hibernate.annotations.SQLRestriction;

@Getter
@NoArgsConstructor(access = AccessLevel.PROTECTED)
@SQLDelete(sql = "UPDATE asset SET is_deleted = TRUE WHERE id = ?")
@SQLRestriction("is_deleted = false")
@DynamicUpdate
@Entity
@Table(name = "asset", indexes = {
        @Index(name = "idx_asset_user_id", columnList = "user_id")
}, uniqueConstraints = {
        @UniqueConstraint(name = "uk_asset_user_client", columnNames = {"user_id", "client_key"})
})
public class AssetEntity extends BaseTimeEntity {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    @Comment("자산 고유 식별자")
    private Long id;

    @Column(nullable = false)
    @Comment("유저 식별자")
    private Long userId;

    @Column(nullable = false, length = 20)
    @Comment("자산 이름")
    private String name;

    @Column(nullable = false)
    @Comment("직접 적은 금액 (원)")
    private BigInteger amount;

    @Column(nullable = false)
    @Comment("금액 기준일")
    private LocalDate asOf;

    @Enumerated(EnumType.STRING)
    @Column(nullable = false, length = 10)
    @Comment("자산 종류 (BANK, SAVINGS, CASH)")
    private AssetKind kind;

    @Column(length = 100)
    @Comment("중복 방지 키. 기기가 만든다. 지운 행에도 남아 다시 들어오는 것을 막는다")
    private String clientKey;

    @Comment("삭제 여부")
    @ColumnDefault("false")
    private Boolean isDeleted = Boolean.FALSE;

    @Builder
    private AssetEntity(Long id, Long userId, String name, BigInteger amount, LocalDate asOf, AssetKind kind,
            String clientKey) {
        this.id = id;
        this.userId = userId;
        this.name = name;
        this.amount = amount;
        this.asOf = asOf;
        this.kind = kind;
        this.clientKey = clientKey;
    }

    public static AssetEntity from(Asset asset) {
        return AssetEntity.builder()
                .id(asset.getId())
                .userId(asset.getUserId())
                .name(asset.getName())
                .amount(asset.getAmount())
                .asOf(asset.getAsOf())
                .kind(asset.getKind())
                .clientKey(asset.getClientKey())
                .build();
    }

    public void update(Asset asset) {
        this.name = asset.getName();
        this.amount = asset.getAmount();
        this.asOf = asset.getAsOf();
        this.kind = asset.getKind();
    }

    public Asset toDomain() {
        return Asset.builder()
                .id(id)
                .userId(userId)
                .name(name)
                .amount(amount)
                .asOf(asOf)
                .kind(kind)
                .clientKey(clientKey)
                .build();
    }
}

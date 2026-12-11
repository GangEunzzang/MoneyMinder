package com.moneyminder.domain.sharing.group.adapter.out.persistence.entity;

import com.moneyminder.domain.sharing.group.domain.ShareGroup;
import com.moneyminder.global.base.BaseTimeEntity;
import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.Table;
import lombok.AccessLevel;
import lombok.Builder;
import lombok.Getter;
import lombok.NoArgsConstructor;
import org.hibernate.annotations.ColumnDefault;
import org.hibernate.annotations.Comment;
import org.hibernate.annotations.SQLDelete;
import org.hibernate.annotations.SQLRestriction;

@Getter
@NoArgsConstructor(access = AccessLevel.PROTECTED)
@SQLDelete(sql = "UPDATE share_group SET is_deleted = TRUE WHERE id = ?")
@SQLRestriction("is_deleted = false")
@Entity
@Table(name = "share_group")
public class ShareGroupEntity extends BaseTimeEntity {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    @Comment("공유 그룹 고유 식별자")
    private Long id;

    @Column(nullable = false, length = 30)
    @Comment("그룹 이름")
    private String name;

    @Column(nullable = false)
    @Comment("만든 사용자 식별자")
    private Long createdBy;

    @Comment("삭제 여부. 마지막 멤버가 나가면 켠다")
    @ColumnDefault("false")
    private Boolean isDeleted = Boolean.FALSE;

    @Builder
    private ShareGroupEntity(Long id, String name, Long createdBy) {
        this.id = id;
        this.name = name;
        this.createdBy = createdBy;
    }

    public static ShareGroupEntity from(ShareGroup group) {
        return ShareGroupEntity.builder()
                .id(group.getId())
                .name(group.getName())
                .createdBy(group.getCreatedBy())
                .build();
    }

    public ShareGroup toDomain() {
        return ShareGroup.builder()
                .id(id)
                .name(name)
                .createdBy(createdBy)
                .build();
    }
}

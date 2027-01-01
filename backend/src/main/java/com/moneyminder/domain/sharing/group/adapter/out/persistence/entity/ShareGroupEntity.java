package com.moneyminder.domain.sharing.group.adapter.out.persistence.entity;

import com.moneyminder.domain.sharing.group.domain.ShareGroup;
import com.moneyminder.domain.sharing.group.domain.ShareGroupMember;
import com.moneyminder.global.base.BaseTimeEntity;
import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.Table;
import jakarta.persistence.UniqueConstraint;
import java.util.List;
import lombok.AccessLevel;
import lombok.Builder;
import lombok.Getter;
import lombok.NoArgsConstructor;
import org.hibernate.annotations.ColumnDefault;
import org.hibernate.annotations.Comment;
import org.hibernate.annotations.SQLRestriction;

@Getter
@NoArgsConstructor(access = AccessLevel.PROTECTED)
@SQLRestriction("is_deleted = false")
@Entity
@Table(name = "share_group", uniqueConstraints = {
        @UniqueConstraint(name = "uk_share_group_created_by_request_key", columnNames = {"created_by", "request_key"})
})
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

    @Column(length = ShareGroup.MAX_REQUEST_KEY_LENGTH)
    @Comment("만들기 요청 열쇠. 같은 요청이 두 번 와도 한 그룹만 만든다")
    private String requestKey;

    @Comment("삭제 여부. 마지막 멤버가 나가면 켠다")
    @ColumnDefault("false")
    private Boolean isDeleted = Boolean.FALSE;

    @Builder
    private ShareGroupEntity(Long id, String name, Long createdBy, String requestKey, boolean isDeleted) {
        this.id = id;
        this.name = name;
        this.createdBy = createdBy;
        this.requestKey = requestKey;
        this.isDeleted = isDeleted;
    }

    public static ShareGroupEntity from(ShareGroup group) {
        return ShareGroupEntity.builder()
                .id(group.getId())
                .name(group.getName())
                .createdBy(group.getCreatedBy())
                .requestKey(group.getRequestKey())
                .isDeleted(group.isDeleted())
                .build();
    }

    public void update(ShareGroup group) {
        this.name = group.getName();
        this.requestKey = group.getRequestKey();
        this.isDeleted = group.isDeleted();
    }

    public ShareGroup toDomain(List<ShareGroupMember> members) {
        return ShareGroup.builder()
                .id(id)
                .name(name)
                .createdBy(createdBy)
                .requestKey(requestKey)
                .deleted(isDeleted)
                .members(members)
                .build();
    }
}

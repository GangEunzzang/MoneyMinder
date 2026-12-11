package com.moneyminder.domain.sharing.group.domain;

import com.moneyminder.domain.sharing.group.domain.type.ShareGroupRole;
import java.time.LocalDateTime;
import java.util.Comparator;
import lombok.Builder;
import lombok.Getter;
import org.springframework.util.Assert;

@Getter
public class ShareGroupMember {

    static final Comparator<ShareGroupMember> SENIORITY = Comparator
            .comparing(ShareGroupMember::getJoinedAt)
            .thenComparing(ShareGroupMember::getId, Comparator.nullsLast(Comparator.naturalOrder()));

    private final Long id;
    private final Long groupId;
    private final Long userId;
    private ShareGroupRole role;
    private final LocalDateTime joinedAt;

    @Builder
    private ShareGroupMember(Long id, Long groupId, Long userId, ShareGroupRole role, LocalDateTime joinedAt) {
        Assert.notNull(groupId, "groupId must not be null");
        Assert.notNull(userId, "userId must not be null");
        Assert.notNull(role, "role must not be null");
        Assert.notNull(joinedAt, "joinedAt must not be null");

        this.id = id;
        this.groupId = groupId;
        this.userId = userId;
        this.role = role;
        this.joinedAt = joinedAt;
    }

    public static ShareGroupMember founderOf(ShareGroup group, LocalDateTime now) {
        Assert.notNull(group.getId(), "group must be saved first");

        return ShareGroupMember.builder()
                .groupId(group.getId())
                .userId(group.getCreatedBy())
                .role(ShareGroupRole.ADMIN)
                .joinedAt(now)
                .build();
    }

    static ShareGroupMember joining(Long groupId, Long userId, LocalDateTime now) {
        return ShareGroupMember.builder()
                .groupId(groupId)
                .userId(userId)
                .role(ShareGroupRole.MEMBER)
                .joinedAt(now)
                .build();
    }

    void promote() {
        this.role = ShareGroupRole.ADMIN;
    }

    public boolean isAdmin() {
        return ShareGroupRole.ADMIN.equals(role);
    }

    public boolean is(Long userId) {
        return this.userId.equals(userId);
    }

    /** 닉네임이 없는 멤버도 목록에서 서로 구별되게 식별자 끝 네 자리를 붙인다. */
    public String displayName(String nickname) {
        if (nickname != null && !nickname.isBlank()) {
            return nickname;
        }

        return "사용자 %04d".formatted(userId % 10_000);
    }
}

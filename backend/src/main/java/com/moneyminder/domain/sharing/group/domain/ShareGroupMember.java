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
    private final Long userId;
    private ShareGroupRole role;
    private final LocalDateTime joinedAt;

    @Builder
    private ShareGroupMember(Long id, Long userId, ShareGroupRole role, LocalDateTime joinedAt) {
        Assert.notNull(userId, "userId must not be null");
        Assert.notNull(role, "role must not be null");
        Assert.notNull(joinedAt, "joinedAt must not be null");

        this.id = id;
        this.userId = userId;
        this.role = role;
        this.joinedAt = joinedAt;
    }

    static ShareGroupMember founder(Long userId, LocalDateTime now) {
        return new ShareGroupMember(null, userId, ShareGroupRole.ADMIN, now);
    }

    static ShareGroupMember joining(Long userId, LocalDateTime now) {
        return new ShareGroupMember(null, userId, ShareGroupRole.MEMBER, now);
    }

    ShareGroupMember handedTo(Long userId) {
        return new ShareGroupMember(null, userId, role, joinedAt);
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

    public String displayName(String nickname) {
        if (nickname != null && !nickname.isBlank()) {
            return nickname;
        }

        return "사용자 %04d".formatted(userId % 10_000);
    }
}

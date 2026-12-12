package com.moneyminder.domain.sharing.group.domain;

import com.moneyminder.global.exception.BaseException;
import com.moneyminder.global.exception.ResultCode;
import java.time.Duration;
import java.time.LocalDateTime;
import lombok.Builder;
import lombok.Getter;
import org.springframework.util.Assert;

@Getter
public class ShareGroupInvite {

    public static final Duration VALIDITY = Duration.ofHours(72);

    private final Long id;
    private final Long groupId;
    private final String tokenHash;
    private final Long createdBy;
    private final LocalDateTime expiresAt;
    private boolean revoked;

    @Builder
    private ShareGroupInvite(Long id, Long groupId, String tokenHash, Long createdBy, LocalDateTime expiresAt,
            boolean revoked) {
        Assert.notNull(groupId, "groupId must not be null");
        Assert.hasText(tokenHash, "tokenHash must not be empty");
        Assert.notNull(createdBy, "createdBy must not be null");
        Assert.notNull(expiresAt, "expiresAt must not be null");

        this.id = id;
        this.groupId = groupId;
        this.tokenHash = tokenHash;
        this.createdBy = createdBy;
        this.expiresAt = expiresAt;
        this.revoked = revoked;
    }

    public static ShareGroupInvite issue(ShareGroup group, Long issuerId, InviteToken token, LocalDateTime now) {
        group.requireAdmin(issuerId);

        return ShareGroupInvite.builder()
                .groupId(group.getId())
                .tokenHash(token.hash())
                .createdBy(issuerId)
                .expiresAt(now.plus(VALIDITY))
                .revoked(false)
                .build();
    }

    public void validateUsable(LocalDateTime now) {
        if (revoked) {
            throw new BaseException(ResultCode.SHARE_INVITE_REVOKED);
        }

        if (!now.isBefore(expiresAt)) {
            throw new BaseException(ResultCode.SHARE_INVITE_EXPIRED);
        }
    }

    public void revoke(ShareGroup group, Long userId) {
        group.requireAdmin(userId);

        if (!groupId.equals(group.getId())) {
            throw new BaseException(ResultCode.SHARE_INVITE_NOT_FOUND);
        }

        this.revoked = true;
    }
}

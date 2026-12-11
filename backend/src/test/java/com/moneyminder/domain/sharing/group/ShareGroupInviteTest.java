package com.moneyminder.domain.sharing.group;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatCode;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import com.moneyminder.domain.sharing.group.domain.InviteToken;
import com.moneyminder.domain.sharing.group.domain.ShareGroupInvite;
import com.moneyminder.domain.sharing.group.domain.ShareGroupMember;
import com.moneyminder.domain.sharing.group.domain.type.ShareGroupRole;
import com.moneyminder.global.exception.ResultCode;
import java.time.LocalDateTime;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;

class ShareGroupInviteTest {

    private static final LocalDateTime NOW = LocalDateTime.of(2026, 12, 1, 9, 0);

    private final ShareGroupMember admin = ShareGroupMember.builder().id(1L).groupId(5L).userId(10L)
            .role(ShareGroupRole.ADMIN).joinedAt(NOW).build();

    @DisplayName("초대 링크는 72시간 동안 쓸 수 있고, 원문이 아니라 해시만 담는다.")
    @Test
    void whenIssued_thenValidFor72HoursAndHashed() {
        InviteToken token = InviteToken.issue();

        ShareGroupInvite invite = ShareGroupInvite.issue(admin, token, NOW);

        assertThat(invite.getGroupId()).isEqualTo(5L);
        assertThat(invite.getCreatedBy()).isEqualTo(10L);
        assertThat(invite.getExpiresAt()).isEqualTo(NOW.plusHours(72));
        assertThat(invite.getTokenHash()).isEqualTo(token.hash()).isNotEqualTo(token.raw()).hasSize(64);
        assertThatCode(() -> invite.validateUsable(NOW.plusHours(71).plusMinutes(59))).doesNotThrowAnyException();
    }

    @DisplayName("72시간이 지나면 기간이 지났다고 답한다.")
    @Test
    void whenExpired_thenExpired() {
        ShareGroupInvite invite = ShareGroupInvite.issue(admin, InviteToken.issue(), NOW);

        assertThatThrownBy(() -> invite.validateUsable(NOW.plusHours(72)))
                .extracting("resultCode").isEqualTo(ResultCode.SHARE_INVITE_EXPIRED);
    }

    @DisplayName("관리자가 끊은 링크는 기간이 남아도 쓸 수 없다.")
    @Test
    void whenRevoked_thenRevoked() {
        ShareGroupInvite invite = ShareGroupInvite.issue(admin, InviteToken.issue(), NOW);

        invite.revoke();

        assertThat(invite.isRevoked()).isTrue();
        assertThatThrownBy(() -> invite.validateUsable(NOW))
                .extracting("resultCode").isEqualTo(ResultCode.SHARE_INVITE_REVOKED);
    }

    @DisplayName("다른 그룹의 링크는 없는 링크로 본다.")
    @Test
    void whenOtherGroup_thenNotFound() {
        ShareGroupInvite invite = ShareGroupInvite.issue(admin, InviteToken.issue(), NOW);

        assertThatCode(() -> invite.validateBelongsTo(5L)).doesNotThrowAnyException();
        assertThatThrownBy(() -> invite.validateBelongsTo(6L))
                .extracting("resultCode").isEqualTo(ResultCode.SHARE_INVITE_NOT_FOUND);
    }

    @DisplayName("멤버는 초대 링크를 만들 수 없다.")
    @Test
    void whenNotAdmin_thenRejected() {
        ShareGroupMember member = ShareGroupMember.builder().id(2L).groupId(5L).userId(20L)
                .role(ShareGroupRole.MEMBER).joinedAt(NOW).build();

        assertThatThrownBy(() -> ShareGroupInvite.issue(member, InviteToken.issue(), NOW))
                .isInstanceOf(IllegalArgumentException.class);
    }

    @DisplayName("같은 원문은 같은 해시가 되고, 원문은 문자열로 찍히지 않는다.")
    @Test
    void tokenHashIsStableAndRawIsMasked() {
        InviteToken issued = InviteToken.issue();
        InviteToken typed = InviteToken.of(" " + issued.raw() + " ");

        assertThat(typed.hash()).isEqualTo(issued.hash());
        assertThat(InviteToken.issue().raw()).isNotEqualTo(issued.raw());
        assertThat(issued.toString()).doesNotContain(issued.raw());
    }
}

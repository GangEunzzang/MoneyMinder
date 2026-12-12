package com.moneyminder.domain.sharing.group;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatCode;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import com.moneyminder.domain.sharing.group.domain.InviteToken;
import com.moneyminder.domain.sharing.group.domain.ShareGroup;
import com.moneyminder.domain.sharing.group.domain.ShareGroupInvite;
import com.moneyminder.domain.sharing.group.domain.ShareGroupMember;
import com.moneyminder.domain.sharing.group.domain.type.ShareGroupRole;
import com.moneyminder.global.exception.ResultCode;
import java.time.LocalDateTime;
import java.util.List;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;

class ShareGroupInviteTest {

    private static final LocalDateTime NOW = LocalDateTime.of(2026, 12, 1, 9, 0);

    private final ShareGroup group = ShareGroup.builder().id(5L).name("우리집").createdBy(10L).members(List.of(
            ShareGroupMember.builder().id(1L).userId(10L).role(ShareGroupRole.ADMIN).joinedAt(NOW).build(),
            ShareGroupMember.builder().id(2L).userId(20L).role(ShareGroupRole.MEMBER).joinedAt(NOW).build()))
            .build();

    @DisplayName("초대 링크는 72시간 동안 쓸 수 있고, 원문이 아니라 해시만 담는다.")
    @Test
    void whenIssued_thenValidFor72HoursAndHashed() {
        InviteToken token = InviteToken.issue();

        ShareGroupInvite invite = ShareGroupInvite.issue(group, 10L, token, NOW);

        assertThat(invite.getGroupId()).isEqualTo(5L);
        assertThat(invite.getCreatedBy()).isEqualTo(10L);
        assertThat(invite.getExpiresAt()).isEqualTo(NOW.plusHours(72));
        assertThat(invite.getTokenHash()).isEqualTo(token.hash()).isNotEqualTo(token.raw()).hasSize(64);
        assertThatCode(() -> invite.validateUsable(NOW.plusHours(71).plusMinutes(59))).doesNotThrowAnyException();
    }

    @DisplayName("72시간이 지나면 기간이 지났다고 답한다.")
    @Test
    void whenExpired_thenExpired() {
        ShareGroupInvite invite = ShareGroupInvite.issue(group, 10L, InviteToken.issue(), NOW);

        assertThatThrownBy(() -> invite.validateUsable(NOW.plusHours(72)))
                .extracting("resultCode").isEqualTo(ResultCode.SHARE_INVITE_EXPIRED);
    }

    @DisplayName("관리자가 끊은 링크는 기간이 남아도 쓸 수 없다.")
    @Test
    void whenRevoked_thenRevoked() {
        ShareGroupInvite invite = ShareGroupInvite.issue(group, 10L, InviteToken.issue(), NOW);

        invite.revoke(group, 10L);

        assertThat(invite.isRevoked()).isTrue();
        assertThatThrownBy(() -> invite.validateUsable(NOW))
                .extracting("resultCode").isEqualTo(ResultCode.SHARE_INVITE_REVOKED);
    }

    @DisplayName("다른 그룹의 링크는 없는 링크로 보고, 멤버는 끊을 수 없다.")
    @Test
    void whenOtherGroupOrNotAdmin_thenRejected() {
        ShareGroupInvite invite = ShareGroupInvite.issue(group, 10L, InviteToken.issue(), NOW);
        ShareGroup other = ShareGroup.builder().id(6L).name("남의집").createdBy(10L).members(List.of(
                ShareGroupMember.builder().id(3L).userId(10L).role(ShareGroupRole.ADMIN).joinedAt(NOW).build()))
                .build();

        assertThatThrownBy(() -> invite.revoke(other, 10L))
                .extracting("resultCode").isEqualTo(ResultCode.SHARE_INVITE_NOT_FOUND);
        assertThatThrownBy(() -> invite.revoke(group, 20L))
                .extracting("resultCode").isEqualTo(ResultCode.SHARE_GROUP_ADMIN_ONLY);
        assertThat(invite.isRevoked()).isFalse();
    }

    @DisplayName("멤버나 멤버가 아닌 사람은 초대 링크를 만들 수 없다.")
    @Test
    void whenNotAdmin_thenCannotIssue() {
        assertThatThrownBy(() -> ShareGroupInvite.issue(group, 20L, InviteToken.issue(), NOW))
                .extracting("resultCode").isEqualTo(ResultCode.SHARE_GROUP_ADMIN_ONLY);
        assertThatThrownBy(() -> ShareGroupInvite.issue(group, 99L, InviteToken.issue(), NOW))
                .extracting("resultCode").isEqualTo(ResultCode.SHARE_GROUP_NOT_FOUND);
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

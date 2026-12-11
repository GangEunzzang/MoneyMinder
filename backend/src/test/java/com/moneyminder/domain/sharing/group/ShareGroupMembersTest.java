package com.moneyminder.domain.sharing.group;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import com.moneyminder.domain.sharing.group.domain.ShareGroup;
import com.moneyminder.domain.sharing.group.domain.ShareGroupMember;
import com.moneyminder.domain.sharing.group.domain.ShareGroupMembers;
import com.moneyminder.domain.sharing.group.domain.ShareGroupMembers.Departure;
import com.moneyminder.domain.sharing.group.domain.type.ShareGroupRole;
import com.moneyminder.global.exception.BaseException;
import com.moneyminder.global.exception.ResultCode;
import java.time.LocalDateTime;
import java.util.ArrayList;
import java.util.List;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;

class ShareGroupMembersTest {

    private static final Long GROUP_ID = 1L;
    private static final LocalDateTime T0 = LocalDateTime.of(2026, 12, 1, 9, 0);

    @DisplayName("관리자가 나가면 가장 먼저 들어온 멤버가 관리자가 된다.")
    @Test
    void whenAdminLeaves_thenOldestMemberBecomesAdmin() {
        ShareGroupMembers members = ShareGroupMembers.of(GROUP_ID, List.of(
                멤버(3L, 30L, ShareGroupRole.MEMBER, T0.plusDays(2)),
                멤버(1L, 10L, ShareGroupRole.ADMIN, T0),
                멤버(2L, 20L, ShareGroupRole.MEMBER, T0.plusDays(1))));

        Departure departure = members.leave(10L);

        assertThat(departure.leaver().getUserId()).isEqualTo(10L);
        assertThat(departure.handedOverTo()).get().extracting(ShareGroupMember::getUserId).isEqualTo(20L);
        assertThat(departure.groupEmptied()).isFalse();
        assertThat(members.find(20L)).get().extracting(ShareGroupMember::isAdmin).isEqualTo(true);
        assertThat(members.size()).isEqualTo(2);
    }

    @DisplayName("들어온 시각이 같으면 식별자가 작은 멤버가 관리자를 넘겨받는다.")
    @Test
    void whenJoinedAtTies_thenSmallerIdWins() {
        ShareGroupMembers members = ShareGroupMembers.of(GROUP_ID, List.of(
                멤버(1L, 10L, ShareGroupRole.ADMIN, T0),
                멤버(5L, 50L, ShareGroupRole.MEMBER, T0.plusHours(1)),
                멤버(4L, 40L, ShareGroupRole.MEMBER, T0.plusHours(1))));

        Departure departure = members.leave(10L);

        assertThat(departure.handedOverTo()).get().extracting(ShareGroupMember::getUserId).isEqualTo(40L);
    }

    @DisplayName("멤버가 나가면 관리자는 그대로다.")
    @Test
    void whenMemberLeaves_thenNoHandover() {
        ShareGroupMembers members = ShareGroupMembers.of(GROUP_ID, List.of(
                멤버(1L, 10L, ShareGroupRole.ADMIN, T0),
                멤버(2L, 20L, ShareGroupRole.MEMBER, T0.plusDays(1))));

        Departure departure = members.leave(20L);

        assertThat(departure.handedOverTo()).isEmpty();
        assertThat(departure.groupEmptied()).isFalse();
        assertThat(members.requireAdmin(10L).getUserId()).isEqualTo(10L);
    }

    @DisplayName("마지막 한 명이 나가면 그룹이 빈다.")
    @Test
    void whenLastMemberLeaves_thenGroupEmptied() {
        ShareGroupMembers members = ShareGroupMembers.of(GROUP_ID, List.of(멤버(1L, 10L, ShareGroupRole.ADMIN, T0)));

        Departure departure = members.leave(10L);

        assertThat(departure.groupEmptied()).isTrue();
        assertThat(departure.handedOverTo()).isEmpty();
        assertThat(members.size()).isZero();
    }

    @DisplayName("멤버가 아닌 사람을 내보내려 하면 멤버를 찾지 못한다.")
    @Test
    void whenLeaveByStranger_thenMemberNotFound() {
        ShareGroupMembers members = ShareGroupMembers.of(GROUP_ID, List.of(멤버(1L, 10L, ShareGroupRole.ADMIN, T0)));

        assertThatThrownBy(() -> members.leave(99L))
                .isInstanceOf(BaseException.class)
                .extracting("resultCode").isEqualTo(ResultCode.SHARE_GROUP_MEMBER_NOT_FOUND);
    }

    @DisplayName("10명이 차면 더 들어오지 못하고, 그 전까지는 멤버로 들어온다.")
    @Test
    void whenTenMembers_thenFull() {
        List<ShareGroupMember> nine = new ArrayList<>();
        nine.add(멤버(1L, 1L, ShareGroupRole.ADMIN, T0));
        for (long i = 2; i <= 9; i++) {
            nine.add(멤버(i, i, ShareGroupRole.MEMBER, T0.plusMinutes(i)));
        }
        ShareGroupMembers members = ShareGroupMembers.of(GROUP_ID, nine);

        ShareGroupMember tenth = members.join(10L, T0.plusDays(1));

        assertThat(tenth.getRole()).isEqualTo(ShareGroupRole.MEMBER);
        assertThat(tenth.getGroupId()).isEqualTo(GROUP_ID);
        assertThat(members.size()).isEqualTo(ShareGroupMembers.MAX_MEMBERS);
        assertThat(members.isFull()).isTrue();
        assertThatThrownBy(() -> members.join(11L, T0.plusDays(2)))
                .isInstanceOf(BaseException.class)
                .extracting("resultCode").isEqualTo(ResultCode.SHARE_GROUP_FULL);
        assertThat(members.size()).isEqualTo(ShareGroupMembers.MAX_MEMBERS);
    }

    @DisplayName("이미 멤버인 사람은 다시 들어오는 길로 오지 않는다.")
    @Test
    void whenJoinTwice_thenRejected() {
        ShareGroupMembers members = ShareGroupMembers.of(GROUP_ID, List.of(멤버(1L, 10L, ShareGroupRole.ADMIN, T0)));

        assertThatThrownBy(() -> members.join(10L, T0)).isInstanceOf(IllegalStateException.class);
    }

    @DisplayName("멤버가 아니면 그룹이 없는 것처럼, 관리자가 아니면 권한이 없다고 답한다.")
    @Test
    void whenNotMemberOrNotAdmin_thenNotFoundOrForbidden() {
        ShareGroupMembers members = ShareGroupMembers.of(GROUP_ID, List.of(
                멤버(1L, 10L, ShareGroupRole.ADMIN, T0),
                멤버(2L, 20L, ShareGroupRole.MEMBER, T0.plusDays(1))));

        assertThatThrownBy(() -> members.requireMember(99L))
                .extracting("resultCode").isEqualTo(ResultCode.SHARE_GROUP_NOT_FOUND);
        assertThatThrownBy(() -> members.requireAdmin(99L))
                .extracting("resultCode").isEqualTo(ResultCode.SHARE_GROUP_NOT_FOUND);
        assertThatThrownBy(() -> members.requireAdmin(20L))
                .extracting("resultCode").isEqualTo(ResultCode.SHARE_GROUP_ADMIN_ONLY);
    }

    @DisplayName("목록은 들어온 순서다.")
    @Test
    void listIsBySeniority() {
        ShareGroupMembers members = ShareGroupMembers.of(GROUP_ID, List.of(
                멤버(3L, 30L, ShareGroupRole.MEMBER, T0.plusDays(2)),
                멤버(1L, 10L, ShareGroupRole.ADMIN, T0)));

        assertThat(members.userIds()).containsExactly(10L, 30L);
    }

    @DisplayName("다른 그룹의 멤버는 섞일 수 없다.")
    @Test
    void whenOtherGroupMember_thenRejected() {
        ShareGroupMember stranger = ShareGroupMember.builder().id(9L).groupId(2L).userId(90L)
                .role(ShareGroupRole.MEMBER).joinedAt(T0).build();

        assertThatThrownBy(() -> ShareGroupMembers.of(GROUP_ID, List.of(stranger)))
                .isInstanceOf(IllegalArgumentException.class);
    }

    @DisplayName("그룹을 만든 사람이 첫 관리자다.")
    @Test
    void founderIsAdmin() {
        ShareGroup group = ShareGroup.builder().id(GROUP_ID).name("  우리집  ").createdBy(10L).build();

        ShareGroupMember founder = ShareGroupMember.founderOf(group, T0);

        assertThat(group.getName()).isEqualTo("우리집");
        assertThat(founder.isAdmin()).isTrue();
        assertThat(founder.getUserId()).isEqualTo(10L);
        assertThat(founder.getGroupId()).isEqualTo(GROUP_ID);
        assertThat(founder.getJoinedAt()).isEqualTo(T0);
    }

    @DisplayName("닉네임이 없으면 식별자 끝 네 자리로 부른다.")
    @Test
    void displayNameFallsBackToUserId() {
        ShareGroupMember member = 멤버(1L, 123_456L, ShareGroupRole.MEMBER, T0);
        ShareGroupMember small = 멤버(2L, 7L, ShareGroupRole.MEMBER, T0);

        assertThat(member.displayName("지민")).isEqualTo("지민");
        assertThat(member.displayName(null)).isEqualTo("사용자 3456");
        assertThat(member.displayName(" ")).isEqualTo("사용자 3456");
        assertThat(small.displayName(null)).isEqualTo("사용자 0007");
    }

    private ShareGroupMember 멤버(Long id, Long userId, ShareGroupRole role, LocalDateTime joinedAt) {
        return ShareGroupMember.builder()
                .id(id)
                .groupId(GROUP_ID)
                .userId(userId)
                .role(role)
                .joinedAt(joinedAt)
                .build();
    }
}

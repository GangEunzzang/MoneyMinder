package com.moneyminder.domain.sharing.group;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import com.moneyminder.domain.sharing.group.domain.ShareGroup;
import com.moneyminder.domain.sharing.group.domain.ShareGroupMember;
import com.moneyminder.domain.sharing.group.domain.event.ShareGroupEvent;
import com.moneyminder.domain.sharing.group.domain.type.ShareGroupRole;
import com.moneyminder.global.exception.BaseException;
import com.moneyminder.global.exception.ResultCode;
import java.time.LocalDateTime;
import java.util.ArrayList;
import java.util.List;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Nested;
import org.junit.jupiter.api.Test;

class ShareGroupTest {

    private static final Long GROUP_ID = 1L;
    private static final LocalDateTime T0 = LocalDateTime.of(2026, 12, 1, 9, 0);

    @Nested
    class 만들기 {

        @DisplayName("만든 사람이 유일한 관리자이고 이름 앞뒤 공백은 뗀다.")
        @Test
        void founderIsOnlyAdmin() {
            ShareGroup group = ShareGroup.create("  우리집  ", 10L, null, T0);

            assertThat(group.getName()).isEqualTo("우리집");
            assertThat(group.memberCount()).isEqualTo(1);
            assertThat(group.requireAdmin(10L).getJoinedAt()).isEqualTo(T0);
            assertThat(group.isDeleted()).isFalse();
        }

        @DisplayName("멤버가 있는 그룹은 관리자가 꼭 한 명이다.")
        @Test
        void exactlyOneAdmin() {
            assertThatThrownBy(() -> 그룹(멤버(1L, 10L, ShareGroupRole.MEMBER, T0)))
                    .isInstanceOf(IllegalArgumentException.class);
            assertThatThrownBy(() -> 그룹(멤버(1L, 10L, ShareGroupRole.ADMIN, T0),
                    멤버(2L, 20L, ShareGroupRole.ADMIN, T0)))
                    .isInstanceOf(IllegalArgumentException.class);
        }
    }

    @Nested
    class 들어오기 {

        @DisplayName("새 사람은 멤버로 들어오고, 이미 멤버면 그 멤버를 그대로 돌려준다.")
        @Test
        void joinIsIdempotent() {
            ShareGroup group = 그룹(멤버(1L, 10L, ShareGroupRole.ADMIN, T0));

            ShareGroupMember joined = group.join(20L, T0.plusDays(1));
            ShareGroupMember again = group.join(20L, T0.plusDays(2));
            ShareGroupMember admin = group.join(10L, T0.plusDays(3));

            assertThat(joined.getRole()).isEqualTo(ShareGroupRole.MEMBER);
            assertThat(again).isSameAs(joined);
            assertThat(admin.isAdmin()).isTrue();
            assertThat(group.memberUserIds()).containsExactly(10L, 20L);
        }

        @DisplayName("10명이 차면 더 들어오지 못하지만, 이미 멤버는 그대로 성공한다.")
        @Test
        void tenIsTheLimit() {
            List<ShareGroupMember> nine = new ArrayList<>();
            nine.add(멤버(1L, 1L, ShareGroupRole.ADMIN, T0));
            for (long i = 2; i <= 9; i++) {
                nine.add(멤버(i, i, ShareGroupRole.MEMBER, T0.plusMinutes(i)));
            }
            ShareGroup group = 그룹(nine.toArray(ShareGroupMember[]::new));

            group.join(10L, T0.plusDays(1));

            assertThat(group.memberCount()).isEqualTo(ShareGroup.MAX_MEMBERS);
            assertThat(group.isFull()).isTrue();
            assertThat(group.join(5L, T0.plusDays(2)).getUserId()).isEqualTo(5L);
            assertThatThrownBy(() -> group.join(11L, T0.plusDays(2)))
                    .extracting("resultCode").isEqualTo(ResultCode.SHARE_GROUP_FULL);
            assertThat(group.memberCount()).isEqualTo(ShareGroup.MAX_MEMBERS);
        }
    }

    @Nested
    class 나가기 {

        @DisplayName("관리자가 나가면 가장 먼저 들어온 멤버가 관리자가 되고, 나감 이벤트가 쌓인다.")
        @Test
        void adminLeaves_thenOldestSucceeds() {
            ShareGroup group = 그룹(
                    멤버(3L, 30L, ShareGroupRole.MEMBER, T0.plusDays(2)),
                    멤버(1L, 10L, ShareGroupRole.ADMIN, T0),
                    멤버(2L, 20L, ShareGroupRole.MEMBER, T0.plusDays(1)));

            group.leave(10L);

            assertThat(group.requireAdmin(20L).getUserId()).isEqualTo(20L);
            assertThat(group.memberUserIds()).containsExactly(20L, 30L);
            assertThat(group.isDeleted()).isFalse();
            assertThat(group.pullEvents()).containsExactly(new ShareGroupEvent.MemberLeft(GROUP_ID, 10L));
            assertThat(group.pullEvents()).isEmpty();
        }

        @DisplayName("들어온 시각이 같으면 식별자가 작은 멤버가 넘겨받는다.")
        @Test
        void tieBreaksById() {
            ShareGroup group = 그룹(
                    멤버(1L, 10L, ShareGroupRole.ADMIN, T0),
                    멤버(5L, 50L, ShareGroupRole.MEMBER, T0.plusHours(1)),
                    멤버(4L, 40L, ShareGroupRole.MEMBER, T0.plusHours(1)));

            group.leave(10L);

            assertThat(group.requireAdmin(40L).getUserId()).isEqualTo(40L);
        }

        @DisplayName("멤버가 나가면 관리자는 그대로다.")
        @Test
        void memberLeaves_thenAdminStays() {
            ShareGroup group = 그룹(
                    멤버(1L, 10L, ShareGroupRole.ADMIN, T0),
                    멤버(2L, 20L, ShareGroupRole.MEMBER, T0.plusDays(1)));

            group.leave(20L);

            assertThat(group.requireAdmin(10L).getUserId()).isEqualTo(10L);
            assertThat(group.memberCount()).isEqualTo(1);
        }

        @DisplayName("마지막 한 명이 나가면 그룹이 지워진 것으로 표시된다.")
        @Test
        void lastLeaves_thenDeleted() {
            ShareGroup group = 그룹(멤버(1L, 10L, ShareGroupRole.ADMIN, T0));

            group.leave(10L);

            assertThat(group.isDeleted()).isTrue();
            assertThat(group.memberCount()).isZero();
            assertThat(group.pullEvents()).containsExactly(new ShareGroupEvent.MemberLeft(GROUP_ID, 10L));
        }

        @DisplayName("멤버가 아니면 나갈 그룹도 없다.")
        @Test
        void strangerLeaves_thenNotFound() {
            ShareGroup group = 그룹(멤버(1L, 10L, ShareGroupRole.ADMIN, T0));

            assertThatThrownBy(() -> group.leave(99L))
                    .extracting("resultCode").isEqualTo(ResultCode.SHARE_GROUP_NOT_FOUND);
            assertThat(group.pullEvents()).isEmpty();
        }
    }

    @Nested
    class 내보내기 {

        @DisplayName("관리자는 멤버를 내보내고, 내보낸 사람의 나감 이벤트가 쌓인다.")
        @Test
        void adminKicks() {
            ShareGroup group = 그룹(
                    멤버(1L, 10L, ShareGroupRole.ADMIN, T0),
                    멤버(2L, 20L, ShareGroupRole.MEMBER, T0.plusDays(1)));

            group.kick(10L, 20L);

            assertThat(group.memberUserIds()).containsExactly(10L);
            assertThat(group.pullEvents()).containsExactly(new ShareGroupEvent.MemberLeft(GROUP_ID, 20L));
        }

        @DisplayName("멤버는 내보내지 못하고, 멤버가 아니면 그룹이 없다고 답한다.")
        @Test
        void onlyAdminKicks() {
            ShareGroup group = 그룹(
                    멤버(1L, 10L, ShareGroupRole.ADMIN, T0),
                    멤버(2L, 20L, ShareGroupRole.MEMBER, T0.plusDays(1)),
                    멤버(3L, 30L, ShareGroupRole.MEMBER, T0.plusDays(2)));

            assertThatThrownBy(() -> group.kick(20L, 30L))
                    .extracting("resultCode").isEqualTo(ResultCode.SHARE_GROUP_ADMIN_ONLY);
            assertThatThrownBy(() -> group.kick(99L, 30L))
                    .extracting("resultCode").isEqualTo(ResultCode.SHARE_GROUP_NOT_FOUND);
            assertThat(group.memberCount()).isEqualTo(3);
            assertThat(group.pullEvents()).isEmpty();
        }

        @DisplayName("관리자는 자기 자신이나 멤버가 아닌 사람을 내보낼 수 없다.")
        @Test
        void cannotKickSelfOrStranger() {
            ShareGroup group = 그룹(멤버(1L, 10L, ShareGroupRole.ADMIN, T0));

            assertThatThrownBy(() -> group.kick(10L, 10L))
                    .isInstanceOf(BaseException.class)
                    .extracting("resultCode").isEqualTo(ResultCode.SHARE_GROUP_CANNOT_KICK_SELF);
            assertThatThrownBy(() -> group.kick(10L, 99L))
                    .extracting("resultCode").isEqualTo(ResultCode.SHARE_GROUP_MEMBER_NOT_FOUND);
        }
    }

    @Nested
    class 탈퇴 {

        @DisplayName("탈퇴로 빠져도 관리자 승계와 빈 그룹 삭제는 같고, 나감 이벤트는 쌓이지 않는다.")
        @Test
        void withdrawWithoutEvent() {
            ShareGroup shared = 그룹(
                    멤버(1L, 10L, ShareGroupRole.ADMIN, T0),
                    멤버(2L, 20L, ShareGroupRole.MEMBER, T0.plusDays(1)));
            ShareGroup alone = 그룹(멤버(3L, 10L, ShareGroupRole.ADMIN, T0));

            shared.withdraw(10L);
            alone.withdraw(10L);
            alone.withdraw(10L);

            assertThat(shared.requireAdmin(20L).getUserId()).isEqualTo(20L);
            assertThat(alone.isDeleted()).isTrue();
            assertThat(shared.pullEvents()).isEmpty();
            assertThat(alone.pullEvents()).isEmpty();
        }
    }

    @Nested
    class 넘겨주기 {

        @DisplayName("역할과 들어온 순서를 그대로 넘기고, 넘긴 사람의 나감 이벤트가 쌓인다.")
        @Test
        void handOverKeepsRoleAndOrder() {
            ShareGroup group = 그룹(
                    멤버(1L, 10L, ShareGroupRole.ADMIN, T0),
                    멤버(2L, 20L, ShareGroupRole.MEMBER, T0.plusDays(1)));

            group.handOver(10L, 99L);

            assertThat(group.memberUserIds()).containsExactly(99L, 20L);
            assertThat(group.requireAdmin(99L).getJoinedAt()).isEqualTo(T0);
            assertThat(group.pullEvents()).containsExactly(new ShareGroupEvent.MemberLeft(GROUP_ID, 10L));
        }

        @DisplayName("받는 사람이 이미 멤버면 겹쳐 넣지 않고, 관리자였을 때만 관리자를 넘긴다.")
        @Test
        void handOverToExistingMember() {
            ShareGroup fromAdmin = 그룹(
                    멤버(1L, 10L, ShareGroupRole.ADMIN, T0),
                    멤버(2L, 20L, ShareGroupRole.MEMBER, T0.plusDays(1)));
            ShareGroup fromMember = 그룹(
                    멤버(1L, 10L, ShareGroupRole.ADMIN, T0),
                    멤버(2L, 20L, ShareGroupRole.MEMBER, T0.plusDays(1)),
                    멤버(3L, 30L, ShareGroupRole.MEMBER, T0.plusDays(2)));

            fromAdmin.handOver(10L, 20L);
            fromMember.handOver(20L, 30L);

            assertThat(fromAdmin.memberUserIds()).containsExactly(20L);
            assertThat(fromAdmin.requireAdmin(20L).isAdmin()).isTrue();
            assertThat(fromMember.memberUserIds()).containsExactly(10L, 30L);
            assertThat(fromMember.findMember(30L).orElseThrow().isAdmin()).isFalse();
        }
    }

    @DisplayName("목록은 들어온 순서이고, 바깥에서 고칠 수 없다.")
    @Test
    void membersBySeniorityAndReadOnly() {
        ShareGroup group = 그룹(
                멤버(3L, 30L, ShareGroupRole.MEMBER, T0.plusDays(2)),
                멤버(1L, 10L, ShareGroupRole.ADMIN, T0));

        assertThat(group.memberUserIds()).containsExactly(10L, 30L);
        assertThatThrownBy(() -> group.getMembers().clear()).isInstanceOf(UnsupportedOperationException.class);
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

    private ShareGroup 그룹(ShareGroupMember... members) {
        return ShareGroup.builder().id(GROUP_ID).name("우리집").createdBy(10L).members(List.of(members)).build();
    }

    private ShareGroupMember 멤버(Long id, Long userId, ShareGroupRole role, LocalDateTime joinedAt) {
        return ShareGroupMember.builder().id(id).userId(userId).role(role).joinedAt(joinedAt).build();
    }
}

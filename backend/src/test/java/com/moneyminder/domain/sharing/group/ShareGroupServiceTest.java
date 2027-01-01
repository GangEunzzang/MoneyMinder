package com.moneyminder.domain.sharing.group;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import com.moneyminder.DatabaseCleanup;
import com.moneyminder.domain.sharing.group.application.port.in.ShareGroupQuery;
import com.moneyminder.domain.sharing.group.application.port.in.ShareGroupUseCase;
import com.moneyminder.domain.sharing.group.application.port.in.ShareInviteQuery;
import com.moneyminder.domain.sharing.group.application.port.in.ShareInviteUseCase;
import com.moneyminder.domain.sharing.group.application.port.in.dto.request.ShareGroupServiceCreateReq;
import com.moneyminder.domain.sharing.group.application.port.in.dto.request.ShareGroupServiceKickReq;
import com.moneyminder.domain.sharing.group.application.port.in.dto.request.ShareGroupServiceLeaveReq;
import com.moneyminder.domain.sharing.group.application.port.in.dto.request.ShareGroupServiceReadReq;
import com.moneyminder.domain.sharing.group.application.port.in.dto.request.ShareGroupServiceWithdrawReq;
import com.moneyminder.domain.sharing.group.application.port.in.dto.request.ShareInviteServiceCreateReq;
import com.moneyminder.domain.sharing.group.application.port.in.dto.request.ShareInviteServiceRevokeReq;
import com.moneyminder.domain.sharing.group.application.port.in.dto.request.ShareInviteServiceTokenReq;
import com.moneyminder.domain.sharing.group.application.port.in.dto.response.ShareGroupMemberRes;
import com.moneyminder.domain.sharing.group.application.port.in.dto.response.ShareGroupRes;
import com.moneyminder.domain.sharing.group.application.port.in.dto.response.ShareGroupSummaryRes;
import com.moneyminder.domain.sharing.group.application.port.in.dto.response.ShareInvitePreviewRes;
import com.moneyminder.domain.sharing.group.application.port.in.dto.response.ShareInviteRes;
import com.moneyminder.domain.sharing.group.application.port.out.ShareGroupInviteRepository;
import com.moneyminder.domain.sharing.group.domain.InviteToken;
import com.moneyminder.domain.sharing.group.domain.ShareGroupInvite;
import com.moneyminder.domain.sharing.group.domain.type.ShareGroupRole;
import com.moneyminder.global.config.ClockConfig;
import com.moneyminder.global.exception.ResultCode;
import java.time.LocalDateTime;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.jdbc.core.JdbcTemplate;

@SpringBootTest
class ShareGroupServiceTest {

    private static final Long ADMIN = 7001L;
    private static final Long JIMIN = 7002L;
    private static final Long MINSU = 7003L;
    private static final Long STRANGER = 7009L;

    @Autowired
    private ShareGroupUseCase shareGroupUseCase;

    @Autowired
    private ShareGroupQuery shareGroupQuery;

    @Autowired
    private ShareInviteUseCase shareInviteUseCase;

    @Autowired
    private ShareInviteQuery shareInviteQuery;

    @Autowired
    private ShareGroupInviteRepository inviteRepository;

    @Autowired
    private JdbcTemplate jdbcTemplate;

    @Autowired
    private DatabaseCleanup databaseCleanup;

    @BeforeEach
    void setUp() {
        databaseCleanup.execute();
    }

    @DisplayName("그룹을 만들면 만든 사람이 유일한 관리자다.")
    @Test
    void whenCreate_thenCreatorIsAdmin() {
        ShareGroupSummaryRes created = 그룹_만들기(ADMIN, "우리집");

        assertThat(created.name()).isEqualTo("우리집");
        assertThat(created.memberCount()).isEqualTo(1);
        assertThat(created.myRole()).isEqualTo(ShareGroupRole.ADMIN);
        assertThat(created.members()).extracting(ShareGroupMemberRes::userId).containsExactly(ADMIN);
        assertThat(created.members().get(0).nickname()).isEqualTo("사용자 7001");
    }

    @DisplayName("초대 링크로 들어오면 멤버가 되고, 같은 링크를 다시 눌러도 한 번만 들어간다.")
    @Test
    void whenAcceptTwice_thenJoinedOnce() {
        Long groupId = 그룹_만들기(ADMIN, "우리집").groupId();
        String token = 초대(groupId, ADMIN).token();

        ShareGroupSummaryRes first = shareInviteUseCase.accept(토큰(JIMIN, token));
        ShareGroupSummaryRes second = shareInviteUseCase.accept(토큰(JIMIN, token));

        assertThat(first.myRole()).isEqualTo(ShareGroupRole.MEMBER);
        assertThat(second.memberCount()).isEqualTo(2);
        assertThat(count("select count(*) from share_group_member where group_id = ?", groupId)).isEqualTo(2);
    }

    @DisplayName("미리보기는 그룹 이름과 인원, 내가 이미 들어와 있는지를 알려준다.")
    @Test
    void whenPreview_thenGroupInfo() {
        Long groupId = 그룹_만들기(ADMIN, "우리집").groupId();
        String token = 초대(groupId, ADMIN).token();

        ShareInvitePreviewRes beforeJoin = shareInviteQuery.getPreview(토큰(JIMIN, token));
        ShareInvitePreviewRes asAdmin = shareInviteQuery.getPreview(토큰(ADMIN, token));

        assertThat(beforeJoin.groupName()).isEqualTo("우리집");
        assertThat(beforeJoin.memberCount()).isEqualTo(1);
        assertThat(beforeJoin.alreadyMember()).isFalse();
        assertThat(beforeJoin.full()).isFalse();
        assertThat(beforeJoin.inviterName()).isEqualTo("사용자 7001");
        assertThat(asAdmin.alreadyMember()).isTrue();
    }

    @DisplayName("관리자가 나가면 가장 오래된 멤버가 관리자가 된다.")
    @Test
    void whenAdminLeaves_thenOldestBecomesAdmin() {
        Long groupId = 그룹_만들기(ADMIN, "우리집").groupId();
        String token = 초대(groupId, ADMIN).token();
        shareInviteUseCase.accept(토큰(JIMIN, token));
        shareInviteUseCase.accept(토큰(MINSU, token));

        shareGroupUseCase.leave(나가기(groupId, ADMIN));

        ShareGroupSummaryRes summary = shareGroupQuery.getSummary(읽기(groupId, JIMIN));
        assertThat(summary.myRole()).isEqualTo(ShareGroupRole.ADMIN);
        assertThat(summary.members()).extracting(ShareGroupMemberRes::userId).containsExactly(JIMIN, MINSU);
        assertThat(summary.members()).extracting(ShareGroupMemberRes::role)
                .containsExactly(ShareGroupRole.ADMIN, ShareGroupRole.MEMBER);
    }

    @DisplayName("마지막 멤버가 나가면 그룹은 지운 것으로 표시되고 더 보이지 않는다.")
    @Test
    void whenLastLeaves_thenGroupSoftDeleted() {
        Long groupId = 그룹_만들기(ADMIN, "혼자").groupId();
        String token = 초대(groupId, ADMIN).token();

        shareGroupUseCase.leave(나가기(groupId, ADMIN));

        assertThat(count("select count(*) from share_group where id = ? and is_deleted = true", groupId)).isEqualTo(1);
        assertThat(count("select count(*) from share_group_member where group_id = ?", groupId)).isZero();
        assertThat(shareGroupQuery.getMyGroups(ADMIN)).isEmpty();
        assertThatThrownBy(() -> shareInviteUseCase.accept(토큰(JIMIN, token)))
                .extracting("resultCode").isEqualTo(ResultCode.SHARE_INVITE_NOT_FOUND);
    }

    @DisplayName("관리자는 멤버를 내보내고, 멤버는 남을 내보내지 못한다.")
    @Test
    void whenKick_thenOnlyAdmin() {
        Long groupId = 그룹_만들기(ADMIN, "우리집").groupId();
        String token = 초대(groupId, ADMIN).token();
        shareInviteUseCase.accept(토큰(JIMIN, token));
        shareInviteUseCase.accept(토큰(MINSU, token));

        assertThatThrownBy(() -> shareGroupUseCase.kick(내보내기(groupId, JIMIN, MINSU)))
                .extracting("resultCode").isEqualTo(ResultCode.SHARE_GROUP_ADMIN_ONLY);

        shareGroupUseCase.kick(내보내기(groupId, ADMIN, MINSU));

        assertThat(shareGroupQuery.getMembers(읽기(groupId, ADMIN)))
                .extracting(ShareGroupMemberRes::userId).containsExactly(ADMIN, JIMIN);
    }

    @DisplayName("멤버가 아닌 사람이 그룹을 보거나 바꾸려 하면 그룹이 없다고 답한다.")
    @Test
    void whenStranger_thenNotFound() {
        Long groupId = 그룹_만들기(ADMIN, "우리집").groupId();

        assertThatThrownBy(() -> shareGroupQuery.getSummary(읽기(groupId, STRANGER)))
                .extracting("resultCode").isEqualTo(ResultCode.SHARE_GROUP_NOT_FOUND);
        assertThatThrownBy(() -> shareGroupQuery.getMembers(읽기(groupId, STRANGER)))
                .extracting("resultCode").isEqualTo(ResultCode.SHARE_GROUP_NOT_FOUND);
        assertThatThrownBy(() -> 초대(groupId, STRANGER))
                .extracting("resultCode").isEqualTo(ResultCode.SHARE_GROUP_NOT_FOUND);
        assertThatThrownBy(() -> shareGroupUseCase.kick(내보내기(groupId, STRANGER, ADMIN)))
                .extracting("resultCode").isEqualTo(ResultCode.SHARE_GROUP_NOT_FOUND);
        assertThatThrownBy(() -> shareGroupUseCase.leave(나가기(groupId, STRANGER)))
                .extracting("resultCode").isEqualTo(ResultCode.SHARE_GROUP_NOT_FOUND);
        assertThatThrownBy(() -> shareGroupUseCase.leave(나가기(groupId + 100, ADMIN)))
                .extracting("resultCode").isEqualTo(ResultCode.SHARE_GROUP_NOT_FOUND);
    }

    @DisplayName("끊은 링크와 기간이 지난 링크, 없는 링크는 각자 다른 이유로 거절된다.")
    @Test
    void whenRevokedOrExpired_thenClearReason() {
        Long groupId = 그룹_만들기(ADMIN, "우리집").groupId();
        ShareInviteRes revoked = 초대(groupId, ADMIN);
        shareInviteUseCase.revoke(ShareInviteServiceRevokeReq.builder()
                .groupId(groupId).inviteId(revoked.inviteId()).userId(ADMIN).build());
        InviteToken expired = 지난_초대(groupId);

        assertThatThrownBy(() -> shareInviteUseCase.accept(토큰(JIMIN, revoked.token())))
                .extracting("resultCode").isEqualTo(ResultCode.SHARE_INVITE_REVOKED);
        assertThatThrownBy(() -> shareInviteQuery.getPreview(토큰(JIMIN, expired.raw())))
                .extracting("resultCode").isEqualTo(ResultCode.SHARE_INVITE_EXPIRED);
        assertThatThrownBy(() -> shareInviteUseCase.accept(토큰(JIMIN, "없는-토큰")))
                .extracting("resultCode").isEqualTo(ResultCode.SHARE_INVITE_NOT_FOUND);
    }

    @DisplayName("다른 그룹의 링크는 그 그룹 관리자라도 끊을 수 없다.")
    @Test
    void whenRevokeOtherGroupsInvite_thenNotFound() {
        Long mine = 그룹_만들기(ADMIN, "우리집").groupId();
        Long others = 그룹_만들기(JIMIN, "남의집").groupId();
        ShareInviteRes othersInvite = 초대(others, JIMIN);

        assertThatThrownBy(() -> shareInviteUseCase.revoke(ShareInviteServiceRevokeReq.builder()
                .groupId(mine).inviteId(othersInvite.inviteId()).userId(ADMIN).build()))
                .extracting("resultCode").isEqualTo(ResultCode.SHARE_INVITE_NOT_FOUND);
        assertThat(shareInviteUseCase.accept(토큰(MINSU, othersInvite.token())).groupId()).isEqualTo(others);
    }

    @DisplayName("내 그룹 목록에는 들어간 그룹만, 들어간 순서로 인원과 내 역할이 나온다.")
    @Test
    void whenListMine_thenOnlyJoined() {
        Long home = 그룹_만들기(ADMIN, "우리집").groupId();
        Long trip = 그룹_만들기(JIMIN, "여행").groupId();
        그룹_만들기(MINSU, "남의그룹");
        shareInviteUseCase.accept(토큰(ADMIN, 초대(trip, JIMIN).token()));

        assertThat(shareGroupQuery.getMyGroups(ADMIN))
                .extracting(ShareGroupRes::groupId, ShareGroupRes::memberCount, ShareGroupRes::myRole)
                .containsExactly(
                        org.assertj.core.groups.Tuple.tuple(home, 1, ShareGroupRole.ADMIN),
                        org.assertj.core.groups.Tuple.tuple(trip, 2, ShareGroupRole.MEMBER));
        assertThat(shareGroupQuery.getMyGroups(STRANGER)).isEmpty();
    }

    @DisplayName("탈퇴하면 모든 그룹에서 빠지고, 관리자 넘김과 빈 그룹 정리가 그대로 일어난다.")
    @Test
    void whenLeaveAllByUser_thenEachGroupHandled() {
        Long shared = 그룹_만들기(ADMIN, "같이").groupId();
        Long alone = 그룹_만들기(ADMIN, "혼자").groupId();
        Long joined = 그룹_만들기(MINSU, "남의").groupId();
        shareInviteUseCase.accept(토큰(JIMIN, 초대(shared, ADMIN).token()));
        shareInviteUseCase.accept(토큰(ADMIN, 초대(joined, MINSU).token()));

        shareGroupUseCase.withdraw(ShareGroupServiceWithdrawReq.builder().userId(ADMIN).build());

        assertThat(count("select count(*) from share_group_member where user_id = ?", ADMIN)).isZero();
        assertThat(shareGroupQuery.getSummary(읽기(shared, JIMIN)).myRole()).isEqualTo(ShareGroupRole.ADMIN);
        assertThat(count("select count(*) from share_group where id = ? and is_deleted = true", alone)).isEqualTo(1);
        assertThat(shareGroupQuery.getSummary(읽기(joined, MINSU)).memberCount()).isEqualTo(1);
    }

    @DisplayName("같은 열쇠로 두 번 만들면 한 그룹이고, 그 그룹을 나간 뒤에는 새로 만들어진다.")
    @Test
    void whenCreateWithSameKey_thenOneGroup() {
        Long first = 열쇠로_만들기("k-1").groupId();
        Long again = 열쇠로_만들기("k-1").groupId();
        Long other = 열쇠로_만들기("k-2").groupId();
        shareGroupUseCase.leave(나가기(first, ADMIN));
        Long afterLeaving = 열쇠로_만들기("k-1").groupId();

        assertThat(again).isEqualTo(first);
        assertThat(other).isNotEqualTo(first);
        assertThat(afterLeaving).isNotIn(first, other);
    }

    @DisplayName("링크 하나를 끊거나 멤버를 내보내면 그때까지 만든 링크가 모두 끊긴다.")
    @Test
    void whenRevokeOrKick_thenEveryInviteRevoked() {
        Long groupId = 그룹_만들기(ADMIN, "우리집").groupId();
        String old = 초대(groupId, ADMIN).token();
        ShareInviteRes latest = 초대(groupId, ADMIN);
        shareInviteUseCase.revoke(ShareInviteServiceRevokeReq.builder()
                .groupId(groupId).inviteId(latest.inviteId()).userId(ADMIN).build());
        assertThatThrownBy(() -> shareInviteUseCase.accept(토큰(JIMIN, old)))
                .extracting("resultCode").isEqualTo(ResultCode.SHARE_INVITE_REVOKED);

        String fresh = 초대(groupId, ADMIN).token();
        shareInviteUseCase.accept(토큰(JIMIN, fresh));
        shareGroupUseCase.kick(내보내기(groupId, ADMIN, JIMIN));

        assertThatThrownBy(() -> shareInviteUseCase.accept(토큰(JIMIN, fresh)))
                .extracting("resultCode").isEqualTo(ResultCode.SHARE_INVITE_REVOKED);
    }

    private ShareGroupSummaryRes 열쇠로_만들기(String requestKey) {
        return shareGroupUseCase.create(ShareGroupServiceCreateReq.builder()
                .userId(ADMIN).name("우리집").requestKey(requestKey).build());
    }

    private ShareGroupSummaryRes 그룹_만들기(Long userId, String name) {
        return shareGroupUseCase.create(ShareGroupServiceCreateReq.builder().userId(userId).name(name).build());
    }

    private ShareInviteRes 초대(Long groupId, Long userId) {
        return shareInviteUseCase.create(ShareInviteServiceCreateReq.builder().groupId(groupId).userId(userId).build());
    }

    private InviteToken 지난_초대(Long groupId) {
        InviteToken token = InviteToken.issue();
        inviteRepository.save(ShareGroupInvite.builder()
                .groupId(groupId)
                .tokenHash(token.hash())
                .createdBy(ADMIN)
                .expiresAt(LocalDateTime.now(ClockConfig.SERVICE_ZONE).minusMinutes(1))
                .build());
        return token;
    }

    private ShareInviteServiceTokenReq 토큰(Long userId, String token) {
        return ShareInviteServiceTokenReq.builder().userId(userId).token(token).build();
    }

    private ShareGroupServiceReadReq 읽기(Long groupId, Long userId) {
        return ShareGroupServiceReadReq.builder().groupId(groupId).userId(userId).build();
    }

    private ShareGroupServiceLeaveReq 나가기(Long groupId, Long userId) {
        return ShareGroupServiceLeaveReq.builder().groupId(groupId).userId(userId).build();
    }

    private ShareGroupServiceKickReq 내보내기(Long groupId, Long adminId, Long targetUserId) {
        return ShareGroupServiceKickReq.builder()
                .groupId(groupId).adminId(adminId).targetUserId(targetUserId).build();
    }

    private int count(String sql, Object... args) {
        return jdbcTemplate.queryForObject(sql, Integer.class, args);
    }
}

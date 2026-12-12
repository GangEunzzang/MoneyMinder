package com.moneyminder.domain.sharing.group;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.doCallRealMethod;
import static org.mockito.Mockito.doThrow;

import com.moneyminder.DatabaseCleanup;
import com.moneyminder.domain.account.user.application.port.in.UserWithdrawUseCase;
import com.moneyminder.domain.account.user.application.port.out.UserRepository;
import com.moneyminder.domain.account.user.domain.User;
import com.moneyminder.domain.account.user.domain.event.UserEvent;
import com.moneyminder.domain.sharing.group.application.port.in.ShareGroupQuery;
import com.moneyminder.domain.sharing.group.application.port.in.ShareGroupUseCase;
import com.moneyminder.domain.sharing.group.application.port.in.ShareInviteUseCase;
import com.moneyminder.domain.sharing.group.application.port.in.dto.request.ShareGroupServiceCreateReq;
import com.moneyminder.domain.sharing.group.application.port.in.dto.request.ShareGroupServiceReadReq;
import com.moneyminder.domain.sharing.group.application.port.in.dto.request.ShareInviteServiceCreateReq;
import com.moneyminder.domain.sharing.group.application.port.in.dto.request.ShareInviteServiceTokenReq;
import com.moneyminder.domain.sharing.group.domain.event.ShareGroupEvent;
import com.moneyminder.domain.sharing.group.domain.type.ShareGroupRole;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.test.mock.mockito.SpyBean;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.test.context.event.ApplicationEvents;
import org.springframework.test.context.event.RecordApplicationEvents;

@RecordApplicationEvents
@SpringBootTest
class ShareGroupWithdrawalTest {

    @Autowired
    private UserWithdrawUseCase userWithdrawUseCase;

    @Autowired
    private UserRepository userRepository;

    @SpyBean
    private ShareGroupUseCase shareGroupUseCase;

    @Autowired
    private ShareGroupQuery shareGroupQuery;

    @Autowired
    private ShareInviteUseCase shareInviteUseCase;

    @Autowired
    private ApplicationEvents events;

    @Autowired
    private JdbcTemplate jdbcTemplate;

    @Autowired
    private DatabaseCleanup databaseCleanup;

    private Long leaver;
    private Long stayer;
    private Long groupId;

    @BeforeEach
    void setUp() {
        databaseCleanup.execute();
        leaver = userRepository.save(User.normalCreate("leaver@moneyminder.com", "나감", "hashed")).getId();
        stayer = userRepository.save(User.normalCreate("stayer@moneyminder.com", "남음", "hashed")).getId();
        groupId = shareGroupUseCase.create(ShareGroupServiceCreateReq.builder().userId(leaver).name("우리집").build())
                .groupId();
        String token = shareInviteUseCase.create(ShareInviteServiceCreateReq.builder()
                .groupId(groupId).userId(leaver).build()).token();
        shareInviteUseCase.accept(ShareInviteServiceTokenReq.builder().userId(stayer).token(token).build());
    }

    @AfterEach
    void restoreSpy() {
        doCallRealMethod().when(shareGroupUseCase).withdraw(any());
    }

    @DisplayName("탈퇴하면 식별자만 담은 탈퇴 이벤트가 나가고, 공유가 같은 트랜잭션에서 관리자를 넘긴다. 나감 이벤트와 장부 행은 없다.")
    @Test
    void whenWithdraw_thenSharingFollowsWithoutRecord() {
        userWithdrawUseCase.withdraw(leaver);

        assertThat(events.stream(UserEvent.Withdrawn.class)).containsExactly(new UserEvent.Withdrawn(leaver));
        assertThat(UserEvent.Withdrawn.class.getRecordComponents()).extracting("name").containsExactly("userId");
        assertThat(events.stream(ShareGroupEvent.MemberLeft.class)).isEmpty();
        assertThat(shareGroupQuery.getSummary(ShareGroupServiceReadReq.builder()
                .groupId(groupId).userId(stayer).build()).myRole()).isEqualTo(ShareGroupRole.ADMIN);
        assertThat(jdbcTemplate.queryForObject(
                "select count(*) from event_publication where event_type like '%Withdrawn%'", Integer.class))
                .isZero();
    }

    @DisplayName("공유 쪽이 실패하면 탈퇴 전체가 되돌아간다.")
    @Test
    void whenSharingFails_thenWithdrawalRolledBack() {
        doThrow(new IllegalStateException("공유 실패")).when(shareGroupUseCase).withdraw(any());

        assertThatThrownBy(() -> userWithdrawUseCase.withdraw(leaver)).isInstanceOf(IllegalStateException.class);

        assertThat(userRepository.findById(leaver)).isPresent();
        assertThat(jdbcTemplate.queryForObject(
                "select count(*) from share_group_member where user_id = ?", Integer.class, leaver)).isEqualTo(1);
    }
}

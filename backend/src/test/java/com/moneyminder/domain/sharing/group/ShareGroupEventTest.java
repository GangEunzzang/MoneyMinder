package com.moneyminder.domain.sharing.group;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import com.moneyminder.DatabaseCleanup;
import com.moneyminder.domain.sharing.group.application.port.in.ShareGroupUseCase;
import com.moneyminder.domain.sharing.group.application.port.in.ShareInviteUseCase;
import com.moneyminder.domain.sharing.group.application.port.in.dto.request.ShareGroupServiceCreateReq;
import com.moneyminder.domain.sharing.group.application.port.in.dto.request.ShareGroupServiceMemberRemoveReq;
import com.moneyminder.domain.sharing.group.application.port.in.dto.request.ShareInviteServiceCreateReq;
import com.moneyminder.domain.sharing.group.application.port.in.dto.request.ShareInviteServiceTokenReq;
import com.moneyminder.domain.sharing.group.domain.event.ShareGroupEvent;
import com.moneyminder.global.exception.BaseException;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.test.context.event.ApplicationEvents;
import org.springframework.test.context.event.RecordApplicationEvents;

@RecordApplicationEvents
@SpringBootTest
class ShareGroupEventTest {

    private static final Long ADMIN = 8001L;
    private static final Long MEMBER = 8002L;
    private static final Long OTHER = 8003L;

    @Autowired
    private ShareGroupUseCase shareGroupUseCase;

    @Autowired
    private ShareInviteUseCase shareInviteUseCase;

    @Autowired
    private ApplicationEvents events;

    @Autowired
    private DatabaseCleanup databaseCleanup;

    private Long groupId;

    @BeforeEach
    void setUp() {
        databaseCleanup.execute();
        groupId = shareGroupUseCase.create(ShareGroupServiceCreateReq.builder().userId(ADMIN).name("우리집").build())
                .groupId();
        String token = shareInviteUseCase.create(ShareInviteServiceCreateReq.builder()
                .groupId(groupId).userId(ADMIN).build()).token();
        shareInviteUseCase.accept(ShareInviteServiceTokenReq.builder().userId(MEMBER).token(token).build());
        shareInviteUseCase.accept(ShareInviteServiceTokenReq.builder().userId(OTHER).token(token).build());
    }

    @DisplayName("멤버가 나가면 나간 사람과 그룹이 담긴 이벤트가 나간다.")
    @Test
    void whenLeave_thenMemberLeft() {
        shareGroupUseCase.removeMember(빼기(MEMBER, MEMBER));

        assertThat(events.stream(ShareGroupEvent.MemberLeft.class))
                .containsExactly(new ShareGroupEvent.MemberLeft(groupId, MEMBER));
    }

    @DisplayName("관리자가 내보내도 내보낸 사람의 이벤트가 나간다.")
    @Test
    void whenKick_thenMemberLeft() {
        shareGroupUseCase.removeMember(빼기(ADMIN, OTHER));

        assertThat(events.stream(ShareGroupEvent.MemberLeft.class))
                .containsExactly(new ShareGroupEvent.MemberLeft(groupId, OTHER));
    }

    @DisplayName("멤버가 남을 내보내려다 거부되면 이벤트를 내지 않는다.")
    @Test
    void whenKickRejected_thenNoEvent() {
        assertThatThrownBy(() -> shareGroupUseCase.removeMember(빼기(MEMBER, OTHER)))
                .isInstanceOf(BaseException.class);

        assertThat(events.stream(ShareGroupEvent.MemberLeft.class)).isEmpty();
    }

    @DisplayName("탈퇴로 빠질 때는 멤버마다 이벤트를 내지 않는다.")
    @Test
    void whenLeaveAllByUser_thenNoEvent() {
        shareGroupUseCase.leaveAllByUser(MEMBER);

        assertThat(events.stream(ShareGroupEvent.MemberLeft.class)).isEmpty();
    }

    private ShareGroupServiceMemberRemoveReq 빼기(Long requesterId, Long targetUserId) {
        return ShareGroupServiceMemberRemoveReq.builder()
                .groupId(groupId).requesterId(requesterId).targetUserId(targetUserId).build();
    }
}

package com.moneyminder.domain.sharing.group;

import static org.assertj.core.api.Assertions.assertThat;

import com.moneyminder.DatabaseCleanup;
import com.moneyminder.domain.sharing.group.application.port.in.ShareGroupUseCase;
import com.moneyminder.domain.sharing.group.application.port.in.ShareInviteUseCase;
import com.moneyminder.domain.sharing.group.application.port.in.dto.request.ShareGroupServiceCreateReq;
import com.moneyminder.domain.sharing.group.application.port.in.dto.request.ShareInviteServiceCreateReq;
import com.moneyminder.domain.sharing.group.application.port.in.dto.request.ShareInviteServiceTokenReq;
import com.moneyminder.domain.sharing.group.domain.ShareGroupMembers;
import com.moneyminder.global.exception.BaseException;
import com.moneyminder.global.exception.ResultCode;
import java.util.ArrayList;
import java.util.List;
import java.util.concurrent.CountDownLatch;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import java.util.concurrent.Future;
import java.util.concurrent.TimeUnit;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.jdbc.core.JdbcTemplate;

@SpringBootTest
class ShareInviteConcurrencyTest {

    private static final Long ADMIN = 9001L;
    private static final int CALLERS = 15;

    @Autowired
    private ShareGroupUseCase shareGroupUseCase;

    @Autowired
    private ShareInviteUseCase shareInviteUseCase;

    @Autowired
    private JdbcTemplate jdbcTemplate;

    @Autowired
    private DatabaseCleanup databaseCleanup;

    @BeforeEach
    void setUp() {
        databaseCleanup.execute();
    }

    @DisplayName("여러 명이 동시에 수락해도 그룹은 10명을 넘지 않고, 넘친 사람은 인원이 찼다는 답을 받는다.")
    @Test
    void whenAcceptConcurrently_thenNeverMoreThanTen() throws Exception {
        Long groupId = shareGroupUseCase.create(ShareGroupServiceCreateReq.builder().userId(ADMIN).name("동시").build())
                .groupId();
        String token = shareInviteUseCase.create(ShareInviteServiceCreateReq.builder()
                .groupId(groupId).userId(ADMIN).build()).token();

        ExecutorService pool = Executors.newFixedThreadPool(CALLERS);
        CountDownLatch ready = new CountDownLatch(CALLERS);
        CountDownLatch start = new CountDownLatch(1);

        try {
            List<Future<ResultCode>> results = new ArrayList<>();
            for (int i = 1; i <= CALLERS; i++) {
                Long userId = ADMIN + i;
                results.add(pool.submit(() -> {
                    ready.countDown();
                    start.await();

                    try {
                        shareInviteUseCase.accept(ShareInviteServiceTokenReq.builder()
                                .userId(userId).token(token).build());
                        return ResultCode.SUCCESS;
                    } catch (BaseException e) {
                        return e.getResultCode();
                    }
                }));
            }

            assertThat(ready.await(10, TimeUnit.SECONDS)).isTrue();
            start.countDown();

            List<ResultCode> outcomes = new ArrayList<>();
            for (Future<ResultCode> result : results) {
                outcomes.add(result.get(30, TimeUnit.SECONDS));
            }

            assertThat(outcomes).filteredOn(ResultCode.SUCCESS::equals).hasSize(ShareGroupMembers.MAX_MEMBERS - 1);
            assertThat(outcomes).filteredOn(ResultCode.SHARE_GROUP_FULL::equals)
                    .hasSize(CALLERS - (ShareGroupMembers.MAX_MEMBERS - 1));
            assertThat(jdbcTemplate.queryForObject("select count(*) from share_group_member where group_id = ?",
                    Integer.class, groupId)).isEqualTo(ShareGroupMembers.MAX_MEMBERS);
        } finally {
            pool.shutdownNow();
            assertThat(pool.awaitTermination(10, TimeUnit.SECONDS)).isTrue();
        }
    }
}

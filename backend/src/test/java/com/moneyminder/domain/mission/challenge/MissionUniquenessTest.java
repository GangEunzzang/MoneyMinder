package com.moneyminder.domain.mission.challenge;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import com.moneyminder.domain.mission.challenge.adapter.out.persistence.repository.MissionJpaRepository;
import com.moneyminder.domain.mission.challenge.application.port.in.MissionUseCase;
import com.moneyminder.domain.mission.challenge.application.port.in.dto.request.MissionServiceStartReq;
import com.moneyminder.domain.mission.challenge.application.port.in.dto.response.MissionRes;
import com.moneyminder.domain.mission.challenge.application.port.out.MissionRepository;
import com.moneyminder.domain.mission.challenge.domain.Mission;
import com.moneyminder.domain.mission.challenge.domain.MissionChange;
import com.moneyminder.domain.mission.challenge.domain.MissionGoal;
import com.moneyminder.domain.mission.challenge.domain.type.MissionPeriod;
import com.moneyminder.global.exception.BaseException;
import java.time.Clock;
import java.time.LocalDate;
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
import org.springframework.dao.DataIntegrityViolationException;

@SpringBootTest
class MissionUniquenessTest {

    private static final Long USER_ID = 9006L;
    private static final String MISSION_CODE = "no-spend";

    @Autowired
    private MissionUseCase missionUseCase;

    @Autowired
    private MissionRepository missionRepository;

    @Autowired
    private MissionJpaRepository missionJpaRepository;

    @Autowired
    private Clock clock;

    @BeforeEach
    void setUp() {
        missionJpaRepository.deleteAllInBatch();
    }

    private Mission 처음(int target, MissionPeriod period) {
        return Mission.start(USER_ID, MISSION_CODE, new MissionChange(target, period, List.of()), null,
                LocalDate.of(2026, 12, 1));
    }

    private MissionServiceStartReq 시작_요청() {
        return MissionServiceStartReq.builder()
                .userId(USER_ID)
                .missionCode(MISSION_CODE)
                .target(4)
                .period(MissionPeriod.WEEK)
                .build();
    }

    @DisplayName("같은 사용자의 같은 미션은 저장소에 두 줄로 들어가지 못한다.")
    @Test
    void whenSameMissionSavedTwice_thenUniqueViolation() {
        missionRepository.save(처음(4, MissionPeriod.WEEK));

        assertThatThrownBy(() -> missionRepository.save(처음(2, MissionPeriod.MONTH)))
                .isInstanceOf(DataIntegrityViolationException.class);
    }

    @DisplayName("멈춘 미션을 다시 시작하면 새 줄을 만들지 않고 있던 줄을 다시 켠다.")
    @Test
    void whenRestartStopped_thenSameRowReused() {
        MissionRes started = missionUseCase.start(시작_요청());
        missionUseCase.stop(started.missionId(), USER_ID);

        MissionRes restarted = missionUseCase.start(시작_요청());

        assertThat(restarted.missionId()).isEqualTo(started.missionId());
        assertThat(missionRepository.findByUserId(USER_ID)).hasSize(1);
    }

    @DisplayName("기기에서 시작한 날을 받고, 오늘보다 뒤면 거절한다.")
    @Test
    void whenStartedOnGiven_thenKeptUnlessFuture() {
        LocalDate past = LocalDate.now(clock).minusDays(10);
        MissionServiceStartReq future = MissionServiceStartReq.builder().userId(USER_ID).missionCode("cafe-diet")
                .target(4).period(MissionPeriod.WEEK).startedOn(LocalDate.now(clock).plusDays(1)).build();

        MissionRes started = missionUseCase.start(MissionServiceStartReq.builder().userId(USER_ID)
                .missionCode(MISSION_CODE).target(4).period(MissionPeriod.WEEK).startedOn(past).build());

        assertThat(started.startedOn()).isEqualTo(past);
        assertThat(missionRepository.findByUserId(USER_ID).get(0).getGoals())
                .containsExactly(new MissionGoal(past, 4, MissionPeriod.WEEK));
        assertThatThrownBy(() -> missionUseCase.start(future)).isInstanceOf(BaseException.class);
    }

    @DisplayName("같은 미션 시작이 동시에 들어와도 줄은 하나만 생긴다.")
    @Test
    void whenStartConcurrently_thenSingleRow() throws Exception {
        int callers = 4;
        ExecutorService pool = Executors.newFixedThreadPool(callers);
        CountDownLatch ready = new CountDownLatch(callers);
        CountDownLatch start = new CountDownLatch(1);

        try {
            List<Future<Boolean>> results = new ArrayList<>();
            for (int i = 0; i < callers; i++) {
                results.add(pool.submit(() -> {
                    ready.countDown();
                    start.await();

                    try {
                        missionUseCase.start(시작_요청());
                        return true;
                    } catch (RuntimeException e) {
                        return false;
                    }
                }));
            }

            assertThat(ready.await(10, TimeUnit.SECONDS)).isTrue();
            start.countDown();

            int succeeded = 0;
            for (Future<Boolean> result : results) {
                succeeded += result.get(30, TimeUnit.SECONDS) ? 1 : 0;
            }

            assertThat(succeeded).isEqualTo(1);
            assertThat(missionRepository.findByUserId(USER_ID)).hasSize(1);
        } finally {
            pool.shutdownNow();
            assertThat(pool.awaitTermination(10, TimeUnit.SECONDS)).isTrue();
        }
    }
}

package com.moneyminder.domain.mission;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import com.moneyminder.domain.mission.application.port.in.MissionUseCase;
import com.moneyminder.domain.mission.application.port.in.dto.request.MissionServiceStartReq;
import com.moneyminder.domain.mission.application.port.in.dto.response.MissionServiceRes;
import com.moneyminder.domain.mission.application.port.out.MissionRepository;
import com.moneyminder.domain.mission.domain.Mission;
import com.moneyminder.domain.mission.domain.type.MissionPeriod;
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

    @BeforeEach
    void setUp() {
        missionRepository.deleteAllInBatch();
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
        missionRepository.save(Mission.start(USER_ID, MISSION_CODE, 4, MissionPeriod.WEEK, LocalDate.of(2026, 12, 1)));

        assertThatThrownBy(() -> missionRepository.save(
                Mission.start(USER_ID, MISSION_CODE, 2, MissionPeriod.MONTH, LocalDate.of(2026, 12, 2))))
                .isInstanceOf(DataIntegrityViolationException.class);
    }

    @DisplayName("멈춘 미션을 다시 시작하면 새 줄을 만들지 않고 있던 줄을 다시 켠다.")
    @Test
    void whenRestartStopped_thenSameRowReused() {
        MissionServiceRes started = missionUseCase.start(시작_요청());
        missionUseCase.stop(started.missionId(), USER_ID);

        MissionServiceRes restarted = missionUseCase.start(시작_요청());

        assertThat(restarted.missionId()).isEqualTo(started.missionId());
        assertThat(missionRepository.findByUserId(USER_ID)).hasSize(1);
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

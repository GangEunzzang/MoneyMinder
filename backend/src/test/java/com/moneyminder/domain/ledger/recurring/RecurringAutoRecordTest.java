package com.moneyminder.domain.ledger.recurring;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.doThrow;

import com.moneyminder.domain.ledger.recurring.application.port.in.RecurringUseCase;
import com.moneyminder.domain.ledger.recurring.application.port.out.ExpenseRecorder;
import com.moneyminder.domain.ledger.recurring.application.port.out.RecurringRepository;
import com.moneyminder.domain.ledger.recurring.domain.Recurring;
import java.math.BigInteger;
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
import org.springframework.boot.test.mock.mockito.SpyBean;
import org.springframework.jdbc.core.JdbcTemplate;

@SpringBootTest
class RecurringAutoRecordTest {

    private static final Long USER_ID = 9002L;

    @Autowired
    private RecurringUseCase recurringUseCase;

    @Autowired
    private RecurringRepository recurringRepository;

    @Autowired
    private JdbcTemplate jdbcTemplate;

    @SpyBean
    private ExpenseRecorder expenseRecorder;

    @BeforeEach
    void setUp() {
        recurringRepository.deleteAllInBatch();
        jdbcTemplate.update("DELETE FROM account_book WHERE user_id = ?", USER_ID);

        recurringRepository.save(
                Recurring.create(USER_ID, "넷플릭스", BigInteger.valueOf(17_000), 1, "카테고리코드", null, true, 3));
    }

    @DisplayName("결제일이 지난 고정지출은 거래로 기록되고, 다시 돌려도 한 번만 기록된다.")
    @Test
    void whenRunTwice_thenRecordedOnce() {
        recurringUseCase.runAutoRecord(USER_ID);
        recurringUseCase.runAutoRecord(USER_ID);

        assertThat(recordedCount()).isEqualTo(1);
        assertThat(recurringRepository.findByUserId(USER_ID).get(0).getLastRecordedMonth()).isNotNull();
    }

    @DisplayName("거래 저장이 실패하면 기록한 달도 찍히지 않는다.")
    @Test
    void whenRecordingFails_thenMonthIsNotStamped() {
        doThrow(new IllegalStateException("저장 실패"))
                .when(expenseRecorder).record(any(), any(), any(), any(), any(), any());

        assertThatThrownBy(() -> recurringUseCase.runAutoRecord(USER_ID)).isInstanceOf(IllegalStateException.class);

        assertThat(recordedCount()).isZero();
        assertThat(recurringRepository.findByUserId(USER_ID).get(0).getLastRecordedMonth()).isNull();
    }

    @DisplayName("같은 자동기록이 동시에 두 번 들어와도 거래는 한 건만 생긴다.")
    @Test
    void whenRunConcurrently_thenRecordedOnce() throws Exception {
        int callers = 2;
        ExecutorService pool = Executors.newFixedThreadPool(callers);
        CountDownLatch ready = new CountDownLatch(callers);
        CountDownLatch start = new CountDownLatch(1);

        try {
            List<Future<Integer>> results = new ArrayList<>();
            for (int i = 0; i < callers; i++) {
                results.add(pool.submit(() -> {
                    ready.countDown();
                    start.await();

                    return recurringUseCase.runAutoRecord(USER_ID).size();
                }));
            }

            assertThat(ready.await(10, TimeUnit.SECONDS)).isTrue();
            start.countDown();

            int reported = 0;
            for (Future<Integer> result : results) {
                reported += result.get(30, TimeUnit.SECONDS);
            }

            assertThat(reported).isEqualTo(1);
            assertThat(recordedCount()).isEqualTo(1);
        } finally {
            pool.shutdownNow();
            assertThat(pool.awaitTermination(10, TimeUnit.SECONDS)).isTrue();
        }
    }

    private int recordedCount() {
        return jdbcTemplate.queryForObject(
                "SELECT COUNT(*) FROM account_book WHERE user_id = ? AND auto_recorded = true", Integer.class, USER_ID);
    }
}

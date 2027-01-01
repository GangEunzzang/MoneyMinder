package com.moneyminder.domain.ledger.recurring;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.doThrow;

import com.moneyminder.domain.ledger.accountbook.domain.type.TransactionType;
import com.moneyminder.domain.ledger.recurring.adapter.out.persistence.repository.RecurringJpaRepository;
import com.moneyminder.domain.ledger.recurring.application.port.in.RecurringUseCase;
import com.moneyminder.domain.ledger.recurring.application.port.out.ExpenseRecorder;
import com.moneyminder.domain.ledger.recurring.application.port.out.RecurringRepository;
import com.moneyminder.domain.ledger.recurring.domain.Recurring;
import com.moneyminder.global.config.ClockConfig;
import java.math.BigInteger;
import java.time.YearMonth;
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
    private RecurringJpaRepository recurringJpaRepository;

    @Autowired
    private JdbcTemplate jdbcTemplate;

    @SpyBean
    private ExpenseRecorder expenseRecorder;

    @BeforeEach
    void setUp() {
        recurringJpaRepository.deleteAllInBatch();
        jdbcTemplate.update("DELETE FROM account_book WHERE user_id = ?", USER_ID);
        jdbcTemplate.update("DELETE FROM event_publication");

        recurringRepository.save(
                Recurring.create(USER_ID, "넷플릭스", BigInteger.valueOf(17_000), 1, "카테고리코드", null, true, 3));
    }

    @DisplayName("결제일이 지난 고정지출은 거래로 기록되고, 다시 돌려도 한 번만 기록된다.")
    @Test
    void whenRunTwice_thenRecordedOnce() {
        recurringUseCase.runAutoRecord(USER_ID, true);
        recurringUseCase.runAutoRecord(USER_ID, true);

        assertThat(recordedCount()).isEqualTo(1);
        assertThat(recurringRepository.findByUserId(USER_ID).get(0).getLastRecordedMonth()).isNotNull();
    }

    @DisplayName("카테고리가 지워진 고정지출도 지출로 기록한다.")
    @Test
    void whenCategoryIsGone_thenStillExpense() {
        recurringUseCase.runAutoRecord(USER_ID, true);

        assertThat(jdbcTemplate.queryForList("SELECT transaction_type FROM account_book WHERE user_id = ?",
                String.class, USER_ID)).containsExactly(TransactionType.EXPENSE.getDbCode());
    }

    @DisplayName("앱을 켜지 않은 달은 등록한 달부터 빠짐없이 기록한다.")
    @Test
    void whenMonthsWereMissed_thenFillAll() {
        YearMonth thisMonth = YearMonth.now(ClockConfig.SERVICE_ZONE);
        Recurring recurring = Recurring.create(USER_ID, "월세", BigInteger.valueOf(500_000), 1, "카테고리코드", null, true, 3);
        recurring.startRecording(thisMonth.minusMonths(2), thisMonth);
        recurringJpaRepository.deleteAllInBatch();
        recurringRepository.save(recurring);

        assertThat(recurringUseCase.runAutoRecord(USER_ID, true)).hasSize(1);

        assertThat(recordedMonths()).containsExactly(thisMonth.minusMonths(2).toString(),
                thisMonth.minusMonths(1).toString(), thisMonth.toString());
        assertThat(recordedEventCount()).isEqualTo(3);
    }

    @DisplayName("빠진 달을 묻지 않은 요청은 이번 달만 기록한다.")
    @Test
    void whenNotAskedForMissed_thenRecordThisMonthOnly() {
        YearMonth thisMonth = YearMonth.now(ClockConfig.SERVICE_ZONE);
        Recurring recurring = Recurring.create(USER_ID, "월세", BigInteger.valueOf(500_000), 1, "카테고리코드", null, true, 3);
        recurring.startRecording(thisMonth.minusMonths(2), thisMonth);
        recurringJpaRepository.deleteAllInBatch();
        recurringRepository.save(recurring);

        recurringUseCase.runAutoRecord(USER_ID, false);

        assertThat(recordedMonths()).containsExactly(thisMonth.toString());
    }

    @DisplayName("기기가 같은 회차를 먼저 올렸거나 사용자가 그 회차를 지웠으면 다시 만들지 않는다.")
    @Test
    void whenOccurrenceExistsOrDeleted_thenSkip() {
        Recurring recurring = recurringRepository.findByUserId(USER_ID).get(0);
        YearMonth thisMonth = YearMonth.now(ClockConfig.SERVICE_ZONE);
        expenseRecorder.record(recurring, thisMonth);
        jdbcTemplate.update("UPDATE account_book SET is_deleted = true WHERE user_id = ?", USER_ID);

        recurringUseCase.runAutoRecord(USER_ID, true);

        assertThat(recordedCount()).isEqualTo(1);
    }

    @DisplayName("거래 저장이 실패하면 기록한 달도 찍히지 않는다.")
    @Test
    void whenRecordingFails_thenMonthIsNotStamped() {
        doThrow(new IllegalStateException("저장 실패"))
                .when(expenseRecorder).record(any(), any());

        assertThatThrownBy(() -> recurringUseCase.runAutoRecord(USER_ID, true)).isInstanceOf(IllegalStateException.class);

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

                    return recurringUseCase.runAutoRecord(USER_ID, true).size();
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

    private List<String> recordedMonths() {
        return jdbcTemplate.queryForList(
                "SELECT capture_key FROM account_book WHERE user_id = ? ORDER BY transaction_date", String.class, USER_ID)
                .stream()
                .map(key -> key.substring(key.lastIndexOf('.') + 1))
                .toList();
    }

    private int recordedEventCount() {
        return jdbcTemplate.queryForObject("""
                SELECT COUNT(DISTINCT serialized_event) FROM event_publication
                WHERE event_type LIKE '%AccountBookEvent$Recorded' AND serialized_event LIKE ?
                """, Integer.class, "%\"userId\":" + USER_ID + "%");
    }

    private int recordedCount() {
        return jdbcTemplate.queryForObject(
                "SELECT COUNT(*) FROM account_book WHERE user_id = ? AND auto_recorded = true", Integer.class, USER_ID);
    }
}

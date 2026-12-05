package com.moneyminder.domain.recurring;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.doThrow;

import com.moneyminder.domain.recurring.application.port.in.RecurringUseCase;
import com.moneyminder.domain.recurring.application.port.out.ExpenseRecorder;
import com.moneyminder.domain.recurring.application.port.out.RecurringRepository;
import com.moneyminder.domain.recurring.domain.Recurring;
import java.math.BigInteger;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.test.mock.mockito.SpyBean;
import org.springframework.jdbc.core.JdbcTemplate;

@SpringBootTest
class RecurringAutoRecordTest {

    private static final String EMAIL = "auto-record@moneyminder.com";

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
        jdbcTemplate.update("DELETE FROM account_book WHERE user_email = ?", EMAIL);

        recurringRepository.save(
                Recurring.create(EMAIL, "넷플릭스", BigInteger.valueOf(17_000), 1, "카테고리코드", null, true, 3));
    }

    @DisplayName("결제일이 지난 고정지출은 거래로 기록되고, 다시 돌려도 한 번만 기록된다.")
    @Test
    void whenRunTwice_thenRecordedOnce() {
        recurringUseCase.runAutoRecord(EMAIL);
        recurringUseCase.runAutoRecord(EMAIL);

        assertThat(recordedCount()).isEqualTo(1);
        assertThat(recurringRepository.findByUserEmail(EMAIL).get(0).getLastRecordedMonth()).isNotNull();
    }

    @DisplayName("거래 저장이 실패하면 기록한 달도 찍히지 않는다.")
    @Test
    void whenRecordingFails_thenMonthIsNotStamped() {
        doThrow(new IllegalStateException("저장 실패"))
                .when(expenseRecorder).record(any(), any(), any(), any(), any(), any());

        assertThatThrownBy(() -> recurringUseCase.runAutoRecord(EMAIL)).isInstanceOf(IllegalStateException.class);

        assertThat(recordedCount()).isZero();
        assertThat(recurringRepository.findByUserEmail(EMAIL).get(0).getLastRecordedMonth()).isNull();
    }

    private int recordedCount() {
        return jdbcTemplate.queryForObject(
                "SELECT COUNT(*) FROM account_book WHERE user_email = ? AND auto_recorded = true", Integer.class, EMAIL);
    }
}

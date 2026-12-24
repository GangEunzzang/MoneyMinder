package com.moneyminder.domain.sharing.share;

import static org.assertj.core.api.Assertions.assertThat;

import com.moneyminder.DatabaseCleanup;
import com.moneyminder.domain.ledger.category.domain.type.CategoryType;
import com.moneyminder.domain.sharing.share.application.port.in.RecordShareUseCase;
import com.moneyminder.domain.sharing.share.application.port.in.dto.request.RecordShareServiceRecordReq;
import com.moneyminder.domain.sharing.share.application.port.in.dto.request.RecordShareServiceShareReq;
import com.moneyminder.domain.sharing.share.application.port.out.RecordShareRepository;
import com.moneyminder.domain.sharing.share.domain.RecordShare;
import com.moneyminder.domain.sharing.share.domain.ShareableRecord;
import java.time.LocalDate;
import java.util.concurrent.CompletableFuture;
import java.util.concurrent.TimeUnit;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.transaction.support.TransactionTemplate;

@SpringBootTest
class RecordShareRaceTest {

    private static final Long JIMIN = 9401L;
    private static final LocalDate DATE = LocalDate.of(2026, 12, 3);

    @Autowired
    private RecordShareUseCase recordShareUseCase;

    @Autowired
    private RecordShareRepository recordShareRepository;

    @Autowired
    private TransactionTemplate transactionTemplate;

    @Autowired
    private ShareFixture fixture;

    @Autowired
    private DatabaseCleanup databaseCleanup;

    private Long groupId;
    private Long otherGroupId;
    private Long accountId;

    @BeforeEach
    void setUp() {
        fixture.awaitEvents();
        databaseCleanup.execute();
        groupId = fixture.group(JIMIN);
        otherGroupId = fixture.group(JIMIN);
        accountId = fixture.record(JIMIN, fixture.category(JIMIN, CategoryType.EXPENSE), null, DATE, 12_000, false);
    }

    @DisplayName("자동 공유가 아직 커밋되지 않은 순간에 다른 그룹을 고르면 고른 그룹이 이긴다.")
    @Test
    void whenShareRacesWithRule_thenChosenGroupWins() throws Exception {
        자동_공유와_겹쳐(() -> recordShareUseCase.share(RecordShareServiceShareReq.builder()
                .accountId(accountId).userId(JIMIN).groupId(otherGroupId).build()));

        assertThat(fixture.shareCount(accountId)).isEqualTo(1);
        assertThat(fixture.shareOf(accountId))
                .containsEntry("group_id", otherGroupId)
                .containsEntry("via", "MANUAL");
    }

    @DisplayName("이미 있는 행은 다시 넣지 않고, 같은 트랜잭션에서 이어서 끌 수 있다.")
    @Test
    void whenInsertTwice_thenTransactionSurvives() {
        transactionTemplate.executeWithoutResult(status -> {
            assertThat(recordShareRepository.insertIfAbsent(자동_공유())).isTrue();
            assertThat(recordShareRepository.insertIfAbsent(자동_공유())).isFalse();
            recordShareUseCase.optOut(RecordShareServiceRecordReq.builder()
                    .accountId(accountId).userId(JIMIN).build());
        });

        assertThat(fixture.shareCount(accountId)).isEqualTo(1);
        assertThat(fixture.shareOf(accountId)).containsEntry("state", "OPTED_OUT");
    }

    private void 자동_공유와_겹쳐(Runnable action) throws Exception {
        CompletableFuture<Void> user = transactionTemplate.execute(status -> {
            recordShareRepository.insertIfAbsent(자동_공유());
            CompletableFuture<Void> started = CompletableFuture.runAsync(action);
            잠깐_기다린다();
            return started;
        });

        user.get(10, TimeUnit.SECONDS);
    }

    private RecordShare 자동_공유() {
        return RecordShare.byRule(ShareableRecord.builder()
                .accountId(accountId).userId(JIMIN).transactionDate(DATE).expense(true).build(), groupId);
    }

    private static void 잠깐_기다린다() {
        try {
            Thread.sleep(300);
        } catch (InterruptedException e) {
            Thread.currentThread().interrupt();
        }
    }
}

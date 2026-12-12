package com.moneyminder.domain.sharing.share;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.BDDMockito.willReturn;

import com.moneyminder.DatabaseCleanup;
import com.moneyminder.domain.ledger.accountbook.domain.event.AccountBookEvent;
import com.moneyminder.domain.ledger.category.domain.type.CategoryType;
import com.moneyminder.domain.sharing.share.application.port.in.AutoShareRuleUseCase;
import com.moneyminder.domain.sharing.share.application.port.in.RecordShareUseCase;
import com.moneyminder.domain.sharing.share.application.port.in.dto.request.AutoShareRuleServiceTurnOnReq;
import com.moneyminder.domain.sharing.share.application.port.in.dto.request.RecordShareServiceShareReq;
import com.moneyminder.domain.sharing.share.application.port.out.RecordShareRepository;
import java.time.LocalDate;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.test.mock.mockito.SpyBean;
import org.springframework.context.ApplicationEventPublisher;
import org.springframework.transaction.support.TransactionTemplate;

@SpringBootTest
class RecordShareRuleRaceTest {

    private static final Long JIMIN = 9501L;
    private static final LocalDate DATE = LocalDate.of(2026, 11, 20);

    @SpyBean
    private RecordShareRepository recordShareRepository;

    @Autowired
    private RecordShareUseCase recordShareUseCase;

    @Autowired
    private AutoShareRuleUseCase autoShareRuleUseCase;

    @Autowired
    private ApplicationEventPublisher eventPublisher;

    @Autowired
    private TransactionTemplate transactionTemplate;

    @Autowired
    private ShareFixture fixture;

    @Autowired
    private DatabaseCleanup databaseCleanup;

    private Long groupId;
    private Long card;
    private Long accountId;

    @BeforeEach
    void setUp() {
        fixture.awaitEvents();
        databaseCleanup.execute();
        groupId = fixture.group(JIMIN);
        card = fixture.card(JIMIN);
        accountId = fixture.record(JIMIN, fixture.category(JIMIN, CategoryType.EXPENSE), card, DATE, 12_000, false);
        autoShareRuleUseCase.turnOn(AutoShareRuleServiceTurnOnReq.builder()
                .paymentMethodId(card).userId(JIMIN).groupId(groupId).build());
        recordShareUseCase.share(RecordShareServiceShareReq.builder()
                .accountId(accountId).userId(JIMIN).groupId(groupId).build());
        willReturn(false).given(recordShareRepository).existsByAccountBookId(any());
    }

    @DisplayName("규칙 공유가 직접 공유와 부딪혀 같은 기록을 넣으려 해도 이미 공유된 것으로 보고 리스너를 마친다.")
    @Test
    void whenRuleInsertRacesManualShare_thenListenerCompletes() {
        transactionTemplate.executeWithoutResult(status -> eventPublisher.publishEvent(
                new AccountBookEvent.Recorded(accountId, JIMIN, card, DATE, false)));
        fixture.awaitEvents();

        assertThat(fixture.shareCount(accountId)).isEqualTo(1);
        assertThat(fixture.shareOf(accountId)).containsEntry("via", "MANUAL");
    }
}

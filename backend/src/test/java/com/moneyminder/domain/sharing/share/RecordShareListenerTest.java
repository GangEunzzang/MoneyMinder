package com.moneyminder.domain.sharing.share;

import static org.assertj.core.api.Assertions.assertThat;

import com.moneyminder.DatabaseCleanup;
import com.moneyminder.domain.account.user.domain.event.UserEvent;
import com.moneyminder.domain.ledger.accountbook.application.port.in.AccountBookUseCase;
import com.moneyminder.domain.ledger.accountbook.application.port.in.dto.request.AccountBookServiceUpdateReq;
import com.moneyminder.domain.ledger.accountbook.domain.event.AccountBookEvent;
import com.moneyminder.domain.ledger.category.domain.type.CategoryType;
import com.moneyminder.domain.ledger.paymentmethod.application.port.in.PaymentMethodUseCase;
import com.moneyminder.domain.ledger.paymentmethod.domain.event.PaymentMethodEvent;
import com.moneyminder.domain.sharing.group.application.port.in.ShareGroupUseCase;
import com.moneyminder.domain.sharing.group.application.port.in.dto.request.ShareGroupServiceLeaveReq;
import com.moneyminder.domain.sharing.group.domain.event.ShareGroupEvent;
import com.moneyminder.domain.sharing.share.application.port.in.AutoShareRuleUseCase;
import com.moneyminder.domain.sharing.share.application.port.in.RecordShareUseCase;
import com.moneyminder.domain.sharing.share.application.port.in.dto.request.AutoShareRuleServiceTurnOnReq;
import com.moneyminder.domain.sharing.share.application.port.in.dto.request.RecordShareServiceRecordReq;
import com.moneyminder.domain.sharing.share.application.port.in.dto.request.RecordShareServiceShareReq;
import java.math.BigInteger;
import java.time.LocalDate;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.context.ApplicationEventPublisher;
import org.springframework.transaction.support.TransactionTemplate;

@SpringBootTest
class RecordShareListenerTest {

    private static final Long JIMIN = 9301L;
    private static final Long MINSU = 9302L;
    private static final LocalDate DATE = LocalDate.of(2026, 11, 20);

    @Autowired
    private AccountBookUseCase accountBookUseCase;

    @Autowired
    private PaymentMethodUseCase paymentMethodUseCase;

    @Autowired
    private ShareGroupUseCase shareGroupUseCase;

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
    private Long otherGroupId;
    private String expense;
    private Long card;

    @BeforeEach
    void setUp() {
        fixture.awaitEvents();
        databaseCleanup.execute();
        groupId = fixture.group(JIMIN, MINSU);
        otherGroupId = fixture.group(MINSU);
        expense = fixture.category(JIMIN, CategoryType.EXPENSE);
        card = fixture.card(JIMIN);
        규칙_켜기(JIMIN, card, groupId);
    }

    @DisplayName("규칙이 걸린 카드로 기록하면 커밋 뒤 그 그룹에 RULE 로 공유된다.")
    @Test
    void whenRecordedWithRule_thenShared() {
        Long accountId = fixture.record(JIMIN, expense, card, DATE, 12_000, false);

        assertThat(fixture.shareOf(accountId))
                .containsEntry("group_id", groupId)
                .containsEntry("state", "SHARED")
                .containsEntry("via", "RULE");
    }

    @DisplayName("규칙이 없는 카드나 현금 기록은 공유하지 않는다.")
    @Test
    void whenRecordedWithoutRule_thenNotShared() {
        Long otherCard = fixture.card(JIMIN);
        Long withOtherCard = fixture.record(JIMIN, expense, otherCard, DATE, 12_000, false);
        Long cash = fixture.record(JIMIN, expense, null, DATE, 12_000, false);

        assertThat(fixture.shareCount(withOtherCard)).isZero();
        assertThat(fixture.shareCount(cash)).isZero();
    }

    @DisplayName("규칙이 걸린 카드라도 수입은 규칙으로 공유하지 않는다.")
    @Test
    void whenIncomeRecordedWithRule_thenNotShared() {
        Long refund = fixture.record(JIMIN, fixture.category(JIMIN, CategoryType.INCOME), card, DATE, 12_000, false);

        assertThat(fixture.shareCount(refund)).isZero();
    }

    @DisplayName("확인이 필요한 기록은 확인한 뒤에 규칙으로 공유된다.")
    @Test
    void whenNeedsReview_thenSharedAfterReview() {
        Long accountId = fixture.record(JIMIN, expense, card, DATE, 12_000, true);

        assertThat(fixture.shareCount(accountId)).isZero();

        accountBookUseCase.markReviewed(accountId, JIMIN);
        fixture.awaitEvents();

        assertThat(fixture.shareOf(accountId)).containsEntry("via", "RULE");
    }

    @DisplayName("공유를 끈 기록은 고치거나 다시 확인해도 다시 공유되지 않고, 날짜 사본만 따라간다.")
    @Test
    void whenOptedOutThenUpdated_thenStaysOptedOut() {
        Long accountId = fixture.record(JIMIN, expense, card, DATE, 12_000, false);
        recordShareUseCase.optOut(RecordShareServiceRecordReq.builder().accountId(accountId).userId(JIMIN).build());

        수정(accountId, DATE.plusDays(2));
        accountBookUseCase.markReviewed(accountId, JIMIN);
        fixture.awaitEvents();

        assertThat(fixture.shareOf(accountId))
                .containsEntry("state", "OPTED_OUT");
        assertThat(fixture.shareOf(accountId).get("transaction_date").toString())
                .isEqualTo(DATE.plusDays(2).toString());
    }

    @DisplayName("기록을 지우면 공유 행은 상태와 상관없이 지워진다.")
    @Test
    void whenDeleted_thenRowRemoved() {
        Long shared = fixture.record(JIMIN, expense, card, DATE, 12_000, false);
        Long optedOut = fixture.record(JIMIN, expense, card, DATE, 8_000, false);
        recordShareUseCase.optOut(RecordShareServiceRecordReq.builder().accountId(optedOut).userId(JIMIN).build());

        accountBookUseCase.delete(shared, JIMIN);
        accountBookUseCase.delete(optedOut, JIMIN);
        fixture.awaitEvents();

        assertThat(fixture.shares()).isEmpty();
    }

    @DisplayName("결제수단을 지우면 그 카드의 규칙이 지워지고 공유한 기록은 남는다.")
    @Test
    void whenPaymentMethodDeleted_thenRuleRemoved() {
        Long accountId = fixture.record(JIMIN, expense, card, DATE, 12_000, false);

        paymentMethodUseCase.delete(card, JIMIN);
        fixture.awaitEvents();

        assertThat(fixture.ruleCount(card)).isZero();
        assertThat(fixture.shareCount(accountId)).isEqualTo(1);
    }

    @DisplayName("멤버가 나가면 그 그룹의 그 사람 공유 · 규칙만 지워지고 다른 그룹 · 다른 사람 것은 남는다.")
    @Test
    void whenMemberLeft_thenOnlyTheirRowsInGroupRemoved() {
        String minsuExpense = fixture.category(MINSU, CategoryType.EXPENSE);
        Long minsuCard = fixture.card(MINSU);
        Long minsuOtherCard = fixture.card(MINSU);
        규칙_켜기(MINSU, minsuCard, groupId);
        규칙_켜기(MINSU, minsuOtherCard, otherGroupId);
        Long minsuShared = fixture.record(MINSU, minsuExpense, minsuCard, DATE, 5_000, false);
        Long minsuOptedOut = fixture.record(MINSU, minsuExpense, minsuCard, DATE, 6_000, false);
        recordShareUseCase.optOut(RecordShareServiceRecordReq.builder().accountId(minsuOptedOut).userId(MINSU)
                .build());
        Long minsuElsewhere = fixture.record(MINSU, minsuExpense, minsuOtherCard, DATE, 7_000, false);
        Long jiminShared = fixture.record(JIMIN, expense, card, DATE, 12_000, false);

        shareGroupUseCase.leave(ShareGroupServiceLeaveReq.builder().groupId(groupId).userId(MINSU).build());
        fixture.awaitEvents();

        assertThat(fixture.shareCount(minsuShared)).isZero();
        assertThat(fixture.shareCount(minsuOptedOut)).isZero();
        assertThat(fixture.shareOf(minsuElsewhere)).containsEntry("group_id", otherGroupId);
        assertThat(fixture.shareOf(jiminShared)).containsEntry("group_id", groupId);
        assertThat(fixture.ruleCount(minsuCard)).isZero();
        assertThat(fixture.ruleCount(minsuOtherCard)).isEqualTo(1);
        assertThat(fixture.ruleCount(card)).isEqualTo(1);
    }

    @DisplayName("같은 이벤트를 두 번 받아도 결과는 한 번 받은 것과 같다.")
    @Test
    void whenDeliveredTwice_thenSameResult() {
        Long accountId = fixture.record(JIMIN, expense, card, DATE, 12_000, false);
        AccountBookEvent.Recorded recorded = new AccountBookEvent.Recorded(accountId, JIMIN, card, DATE, false);
        AccountBookEvent.Updated updated = new AccountBookEvent.Updated(accountId, JIMIN, DATE.plusDays(1));

        두_번_발행(recorded);
        두_번_발행(new AccountBookEvent.Reviewed(accountId, JIMIN, card, DATE));
        수정(accountId, DATE.plusDays(1));
        두_번_발행(updated);

        assertThat(fixture.shares()).hasSize(1);
        assertThat(fixture.shareOf(accountId)).containsEntry("via", "RULE");
        assertThat(fixture.shareOf(accountId).get("transaction_date").toString())
                .isEqualTo(DATE.plusDays(1).toString());

        두_번_발행(new ShareGroupEvent.MemberLeft(groupId, JIMIN));
        두_번_발행(new AccountBookEvent.Deleted(accountId, JIMIN));
        두_번_발행(new PaymentMethodEvent.Deleted(card, JIMIN));

        assertThat(fixture.shares()).isEmpty();
        assertThat(fixture.ruleCount(card)).isZero();
    }

    @DisplayName("직접 공유한 기록에 기록 이벤트가 다시 와도 그룹과 방법이 바뀌지 않는다.")
    @Test
    void whenRecordedAgainAfterManualShare_thenKept() {
        Long accountId = fixture.record(JIMIN, expense, null, DATE, 12_000, false);
        recordShareUseCase.share(RecordShareServiceShareReq.builder()
                .accountId(accountId).userId(JIMIN).groupId(groupId).build());

        두_번_발행(new AccountBookEvent.Recorded(accountId, JIMIN, card, DATE, false));

        assertThat(fixture.shareOf(accountId)).containsEntry("via", "MANUAL");
    }

    @DisplayName("탈퇴하면 그 사람의 공유와 규칙이 함께 지워진다.")
    @Test
    void whenWithdrawn_thenAllRemoved() {
        Long accountId = fixture.record(JIMIN, expense, card, DATE, 12_000, false);

        transactionTemplate.executeWithoutResult(status -> eventPublisher.publishEvent(new UserEvent.Withdrawn(JIMIN)));

        assertThat(fixture.shareCount(accountId)).isZero();
        assertThat(fixture.ruleCount(card)).isZero();
    }

    private void 두_번_발행(Object event) {
        for (int i = 0; i < 2; i++) {
            transactionTemplate.executeWithoutResult(status -> eventPublisher.publishEvent(event));
            fixture.awaitEvents();
        }
    }

    private void 규칙_켜기(Long userId, Long paymentMethodId, Long groupId) {
        autoShareRuleUseCase.turnOn(AutoShareRuleServiceTurnOnReq.builder()
                .paymentMethodId(paymentMethodId).userId(userId).groupId(groupId).build());
    }

    private void 수정(Long accountId, LocalDate date) {
        accountBookUseCase.update(AccountBookServiceUpdateReq.builder()
                .accountId(accountId)
                .userId(JIMIN)
                .categoryCode(expense)
                .paymentMethodId(card)
                .amount(BigInteger.valueOf(12_000))
                .transactionDate(date)
                .merchant("가게")
                .build());
        fixture.awaitEvents();
    }
}

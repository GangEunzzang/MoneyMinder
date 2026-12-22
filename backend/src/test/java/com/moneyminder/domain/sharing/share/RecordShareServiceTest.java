package com.moneyminder.domain.sharing.share;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import com.moneyminder.DatabaseCleanup;
import com.moneyminder.domain.ledger.accountbook.application.port.out.AccountBookRepository;
import com.moneyminder.domain.ledger.category.domain.type.CategoryType;
import com.moneyminder.domain.sharing.share.application.port.in.AutoShareRuleUseCase;
import com.moneyminder.domain.sharing.share.application.port.in.RecordShareQuery;
import com.moneyminder.domain.sharing.share.application.port.in.RecordShareUseCase;
import com.moneyminder.domain.sharing.share.application.port.in.dto.request.AutoShareRuleServiceTurnOnReq;
import com.moneyminder.domain.sharing.share.application.port.in.dto.request.RecordShareServiceGroupMonthReq;
import com.moneyminder.domain.sharing.share.application.port.in.dto.request.RecordShareServiceRecordReq;
import com.moneyminder.domain.sharing.share.application.port.in.dto.request.RecordShareServiceRuleReq;
import com.moneyminder.domain.sharing.share.application.port.in.dto.request.RecordShareServiceShareReq;
import com.moneyminder.domain.sharing.share.application.port.in.dto.response.RecordShareRes;
import com.moneyminder.domain.sharing.share.application.port.in.dto.response.SharedRecordRes;
import com.moneyminder.domain.sharing.share.domain.type.RecordShareState;
import com.moneyminder.domain.sharing.share.domain.type.RecordShareVia;
import com.moneyminder.global.exception.ResultCode;
import java.math.BigInteger;
import java.time.LocalDate;
import java.time.YearMonth;
import java.util.List;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.jdbc.core.JdbcTemplate;

@SpringBootTest
class RecordShareServiceTest {

    private static final Long JIMIN = 9101L;
    private static final Long MINSU = 9102L;
    private static final Long STRANGER = 9103L;
    private static final LocalDate DATE = LocalDate.of(2026, 11, 20);

    @Autowired
    private RecordShareUseCase recordShareUseCase;

    @Autowired
    private RecordShareQuery recordShareQuery;

    @Autowired
    private AutoShareRuleUseCase autoShareRuleUseCase;

    @Autowired
    private AccountBookRepository accountBookRepository;

    @Autowired
    private ShareFixture fixture;

    @Autowired
    private JdbcTemplate jdbcTemplate;

    @Autowired
    private DatabaseCleanup databaseCleanup;

    private Long groupId;
    private Long otherGroupId;
    private String expense;
    private String income;

    @BeforeEach
    void setUp() {
        databaseCleanup.execute();
        groupId = fixture.group(JIMIN, MINSU);
        otherGroupId = fixture.group(JIMIN);
        expense = fixture.category(JIMIN, CategoryType.EXPENSE);
        income = fixture.category(JIMIN, CategoryType.INCOME);
    }

    @DisplayName("내 기록을 직접 공유하면 그 그룹에 MANUAL 로 걸리고 그룹 이름을 돌려준다.")
    @Test
    void whenShare_thenSharedManually() {
        Long accountId = fixture.record(JIMIN, expense, null, DATE, 12_000, false);

        RecordShareRes shared = recordShareUseCase.share(공유(accountId, JIMIN, groupId));

        assertThat(shared.shared()).isTrue();
        assertThat(shared.groupId()).isEqualTo(groupId);
        assertThat(shared.groupName()).isEqualTo("그룹" + JIMIN);
        assertThat(shared.via()).isEqualTo(RecordShareVia.MANUAL);
        assertThat(fixture.shareOf(accountId).get("transaction_date").toString()).isEqualTo(DATE.toString());
    }

    @DisplayName("다른 그룹으로 다시 공유하면 행 하나가 그 그룹으로 옮겨진다.")
    @Test
    void whenShareToOtherGroup_thenMoved() {
        Long accountId = fixture.record(JIMIN, expense, null, DATE, 12_000, false);

        recordShareUseCase.share(공유(accountId, JIMIN, groupId));
        recordShareUseCase.share(공유(accountId, JIMIN, otherGroupId));

        assertThat(fixture.shareCount(accountId)).isEqualTo(1);
        assertThat(fixture.shareOf(accountId).get("group_id")).isEqualTo(otherGroupId);
    }

    @DisplayName("확인이 필요한 기록은 확인하기 전에 직접 공유할 수 없다.")
    @Test
    void whenNeedsReview_thenRejected() {
        Long accountId = fixture.record(JIMIN, expense, null, DATE, 12_000, true);

        assertThatThrownBy(() -> recordShareUseCase.share(공유(accountId, JIMIN, groupId)))
                .extracting("resultCode").isEqualTo(ResultCode.RECORD_SHARE_NEEDS_REVIEW);
        assertThat(fixture.shareCount(accountId)).isZero();
    }

    @DisplayName("남의 기록은 공유할 수 없고, 멤버가 아닌 그룹에는 공유할 수 없다.")
    @Test
    void whenNotOwnerOrNotMember_thenRejected() {
        Long accountId = fixture.record(JIMIN, expense, null, DATE, 12_000, false);
        Long strangerGroup = fixture.group(STRANGER);

        assertThatThrownBy(() -> recordShareUseCase.share(공유(accountId, MINSU, groupId)))
                .extracting("resultCode").isEqualTo(ResultCode.ACCOUNT_BOOK_FORBIDDEN);
        assertThatThrownBy(() -> recordShareUseCase.share(공유(accountId, JIMIN, strangerGroup)))
                .extracting("resultCode").isEqualTo(ResultCode.SHARE_GROUP_NOT_FOUND);
        assertThat(fixture.shareCount(accountId)).isZero();
    }

    @DisplayName("공유를 끈 기록은 규칙이 다시 공유하지 않고, 직접 공유하면 다시 공유된다.")
    @Test
    void whenOptedOut_thenRuleSkipsButManualShares() {
        Long card = fixture.card(JIMIN);
        Long accountId = fixture.record(JIMIN, expense, card, DATE, 12_000, false);
        recordShareUseCase.share(공유(accountId, JIMIN, groupId));

        recordShareUseCase.optOut(기록(accountId, JIMIN));
        규칙_켜기(card, groupId);
        recordShareUseCase.shareByRule(규칙(accountId, card));

        assertThat(fixture.shareOf(accountId).get("state")).isEqualTo(RecordShareState.OPTED_OUT.name());

        recordShareUseCase.share(공유(accountId, JIMIN, groupId));

        assertThat(fixture.shareOf(accountId).get("state")).isEqualTo(RecordShareState.SHARED.name());
        assertThat(fixture.shareOf(accountId).get("via")).isEqualTo(RecordShareVia.MANUAL.name());
    }

    @DisplayName("규칙 공유를 두 번 받아도 행은 하나다.")
    @Test
    void whenRuleTwice_thenOneRow() {
        Long card = fixture.card(JIMIN);
        Long accountId = fixture.record(JIMIN, expense, card, DATE, 12_000, false);
        규칙_켜기(card, groupId);

        recordShareUseCase.shareByRule(규칙(accountId, card));
        recordShareUseCase.shareByRule(규칙(accountId, card));

        assertThat(fixture.shareCount(accountId)).isEqualTo(1);
        assertThat(fixture.shareOf(accountId).get("via")).isEqualTo(RecordShareVia.RULE.name());
    }

    @DisplayName("이미 직접 공유한 기록은 규칙이 다른 그룹으로 옮기지 않는다.")
    @Test
    void whenAlreadyShared_thenRuleKeepsIt() {
        Long card = fixture.card(JIMIN);
        Long accountId = fixture.record(JIMIN, expense, card, DATE, 12_000, false);
        recordShareUseCase.share(공유(accountId, JIMIN, otherGroupId));
        규칙_켜기(card, groupId);

        recordShareUseCase.shareByRule(규칙(accountId, card));

        assertThat(fixture.shareOf(accountId).get("group_id")).isEqualTo(otherGroupId);
        assertThat(fixture.shareOf(accountId).get("via")).isEqualTo(RecordShareVia.MANUAL.name());
    }

    @DisplayName("규칙 주인이 더 이상 그룹 멤버가 아니면 규칙으로 공유하지 않는다.")
    @Test
    void whenRuleOwnerLeftGroup_thenSkipped() {
        String minsuExpense = fixture.category(MINSU, CategoryType.EXPENSE);
        Long card = fixture.card(MINSU);
        Long accountId = fixture.record(MINSU, minsuExpense, card, DATE, 12_000, false);
        autoShareRuleUseCase.turnOn(AutoShareRuleServiceTurnOnReq.builder()
                .paymentMethodId(card).userId(MINSU).groupId(groupId).build());
        jdbcTemplate.update("delete from share_group_member where group_id = ? and user_id = ?", groupId, MINSU);

        recordShareUseCase.shareByRule(RecordShareServiceRuleReq.builder()
                .accountId(accountId).userId(MINSU).paymentMethodId(card).build());

        assertThat(fixture.shareCount(accountId)).isZero();
    }

    @DisplayName("확인 대기 기록이나 결제수단이 없는 기록은 규칙으로 공유하지 않는다.")
    @Test
    void whenNeedsReviewOrNoCard_thenRuleSkips() {
        Long card = fixture.card(JIMIN);
        Long pending = fixture.record(JIMIN, expense, card, DATE, 12_000, true);
        Long cash = fixture.record(JIMIN, expense, null, DATE, 12_000, false);
        규칙_켜기(card, groupId);

        recordShareUseCase.shareByRule(규칙(pending, card));
        recordShareUseCase.shareByRule(RecordShareServiceRuleReq.builder()
                .accountId(pending).userId(JIMIN).paymentMethodId(card).needsReview(true).build());
        recordShareUseCase.shareByRule(RecordShareServiceRuleReq.builder()
                .accountId(cash).userId(JIMIN).build());

        assertThat(fixture.shares()).isEmpty();
    }

    @DisplayName("공유한 적 없는 기록의 공유를 꺼도 아무것도 남지 않는다.")
    @Test
    void whenOptOutUnshared_thenNothing() {
        Long accountId = fixture.record(JIMIN, expense, null, DATE, 12_000, false);

        recordShareUseCase.optOut(기록(accountId, JIMIN));

        assertThat(fixture.shareCount(accountId)).isZero();
        assertThat(recordShareQuery.getShare(기록(accountId, JIMIN)).shared()).isFalse();
    }

    @DisplayName("자동 공유가 걸리기 전에 끈 기록은 뒤늦게 온 자동 공유가 공유하지 않는다.")
    @Test
    void whenOptOutBeforeRuleApplied_thenNeverShared() {
        Long card = fixture.card(JIMIN);
        Long accountId = fixture.record(JIMIN, expense, card, DATE, 12_000, false);
        규칙_켜기(card, groupId);

        recordShareUseCase.optOut(기록(accountId, JIMIN));
        recordShareUseCase.shareByRule(규칙(accountId, card));

        assertThat(recordShareQuery.getShare(기록(accountId, JIMIN)).shared()).isFalse();
    }

    @DisplayName("내 기록의 공유 상태는 공유 중 · 끔 · 안 함을 구분해 보여준다.")
    @Test
    void whenGetShare_thenState() {
        Long accountId = fixture.record(JIMIN, expense, null, DATE, 12_000, false);
        RecordShareRes none = recordShareQuery.getShare(기록(accountId, JIMIN));
        recordShareUseCase.share(공유(accountId, JIMIN, groupId));
        RecordShareRes shared = recordShareQuery.getShare(기록(accountId, JIMIN));
        recordShareUseCase.optOut(기록(accountId, JIMIN));
        RecordShareRes optedOut = recordShareQuery.getShare(기록(accountId, JIMIN));

        assertThat(none.shared()).isFalse();
        assertThat(none.state()).isNull();
        assertThat(shared.shared()).isTrue();
        assertThat(shared.groupName()).isEqualTo("그룹" + JIMIN);
        assertThat(optedOut.shared()).isFalse();
        assertThat(optedOut.state()).isEqualTo(RecordShareState.OPTED_OUT);
        assertThatThrownBy(() -> recordShareQuery.getShare(기록(accountId, MINSU)))
                .extracting("resultCode").isEqualTo(ResultCode.ACCOUNT_BOOK_FORBIDDEN);
    }

    @DisplayName("그룹 내역은 그 달의 공유한 지출 · 수입을 최근 날짜부터, 같은 날은 나중 기록부터 보여준다.")
    @Test
    void whenGroupRecords_thenMonthSortedLatestFirst() {
        Long first = fixture.record(JIMIN, expense, null, DATE, 12_000, false);
        Long second = fixture.record(JIMIN, income, null, DATE, 3_000_000, false);
        Long later = fixture.record(JIMIN, expense, null, DATE.plusDays(3), 4_500, false);
        Long nextMonth = fixture.record(JIMIN, expense, null, DATE.plusMonths(1), 9_000, false);
        Long notShared = fixture.record(JIMIN, expense, null, DATE, 1_000, false);
        Long optedOut = fixture.record(JIMIN, expense, null, DATE, 2_000, false);
        for (Long accountId : List.of(first, second, later, nextMonth, optedOut)) {
            recordShareUseCase.share(공유(accountId, JIMIN, groupId));
        }
        recordShareUseCase.optOut(기록(optedOut, JIMIN));

        List<SharedRecordRes> records = recordShareQuery.getGroupRecords(그룹_내역(MINSU));

        assertThat(records).extracting(SharedRecordRes::accountId).containsExactly(later, second, first)
                .doesNotContain(notShared, nextMonth, optedOut);
        assertThat(records.get(1).categoryType()).isEqualTo("INCOME");
        assertThat(records.get(1).amount()).isEqualTo(BigInteger.valueOf(3_000_000));
        assertThat(records.get(2).categoryType()).isEqualTo("EXPENSE");
        assertThat(records.get(2).categoryName()).isEqualTo("식비");
        assertThat(records.get(2).merchant()).isEqualTo("가게");
        assertThat(records.get(2).sharerUserId()).isEqualTo(JIMIN);
        assertThat(records.get(2).sharerName()).isEqualTo("사용자 %04d".formatted(JIMIN));
    }

    @DisplayName("가계부에서 지운 기록은 삭제 이벤트를 처리하기 전에도 그룹 내역에 나오지 않는다.")
    @Test
    void whenRecordDeletedBeforeEvent_thenHidden() {
        Long kept = fixture.record(JIMIN, expense, null, DATE, 12_000, false);
        Long deleted = fixture.record(JIMIN, expense, null, DATE, 8_000, false);
        recordShareUseCase.share(공유(kept, JIMIN, groupId));
        recordShareUseCase.share(공유(deleted, JIMIN, groupId));

        accountBookRepository.delete(accountBookRepository.getById(deleted));

        assertThat(recordShareQuery.getGroupRecords(그룹_내역(MINSU)))
                .extracting(SharedRecordRes::accountId).containsExactly(kept);
    }

    @DisplayName("나간 멤버의 공유는 나감 이벤트를 처리하기 전에도 그룹 내역에 나오지 않는다.")
    @Test
    void whenSharerLeftBeforeEvent_thenHidden() {
        String minsuExpense = fixture.category(MINSU, CategoryType.EXPENSE);
        Long accountId = fixture.record(MINSU, minsuExpense, null, DATE, 12_000, false);
        recordShareUseCase.share(공유(accountId, MINSU, groupId));
        jdbcTemplate.update("delete from share_group_member where group_id = ? and user_id = ?", groupId, MINSU);

        assertThat(recordShareQuery.getGroupRecords(그룹_내역(JIMIN))).isEmpty();
    }

    @DisplayName("멤버가 아니면 그룹 내역을 볼 수 없다.")
    @Test
    void whenStrangerReads_thenNotFound() {
        assertThatThrownBy(() -> recordShareQuery.getGroupRecords(그룹_내역(STRANGER)))
                .extracting("resultCode").isEqualTo(ResultCode.SHARE_GROUP_NOT_FOUND);
    }

    private void 규칙_켜기(Long card, Long groupId) {
        autoShareRuleUseCase.turnOn(AutoShareRuleServiceTurnOnReq.builder()
                .paymentMethodId(card).userId(JIMIN).groupId(groupId).build());
    }

    private RecordShareServiceShareReq 공유(Long accountId, Long userId, Long groupId) {
        return RecordShareServiceShareReq.builder().accountId(accountId).userId(userId).groupId(groupId).build();
    }

    private RecordShareServiceRecordReq 기록(Long accountId, Long userId) {
        return RecordShareServiceRecordReq.builder().accountId(accountId).userId(userId).build();
    }

    private RecordShareServiceRuleReq 규칙(Long accountId, Long card) {
        return RecordShareServiceRuleReq.builder().accountId(accountId).userId(JIMIN).paymentMethodId(card).build();
    }

    private RecordShareServiceGroupMonthReq 그룹_내역(Long userId) {
        return RecordShareServiceGroupMonthReq.builder()
                .groupId(groupId).userId(userId).month(YearMonth.from(DATE)).build();
    }
}

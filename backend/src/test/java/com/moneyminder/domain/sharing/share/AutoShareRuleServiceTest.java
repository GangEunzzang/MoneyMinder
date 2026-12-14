package com.moneyminder.domain.sharing.share;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import com.moneyminder.DatabaseCleanup;
import com.moneyminder.domain.ledger.category.domain.type.CategoryType;
import com.moneyminder.domain.sharing.share.application.port.in.AutoShareRuleQuery;
import com.moneyminder.domain.sharing.share.application.port.in.AutoShareRuleUseCase;
import com.moneyminder.domain.sharing.share.application.port.in.RecordShareUseCase;
import com.moneyminder.domain.sharing.share.application.port.in.dto.request.AutoShareRuleServiceCardReq;
import com.moneyminder.domain.sharing.share.application.port.in.dto.request.AutoShareRuleServicePreviewReq;
import com.moneyminder.domain.sharing.share.application.port.in.dto.request.AutoShareRuleServiceTurnOnReq;
import com.moneyminder.domain.sharing.share.application.port.in.dto.request.RecordShareServiceRecordReq;
import com.moneyminder.domain.sharing.share.application.port.in.dto.request.RecordShareServiceShareReq;
import com.moneyminder.domain.sharing.share.application.port.in.dto.response.AutoSharePreviewRes;
import com.moneyminder.domain.sharing.share.application.port.in.dto.response.AutoShareRuleRes;
import com.moneyminder.domain.sharing.share.application.port.in.dto.response.AutoShareRuleStateRes;
import com.moneyminder.global.config.ClockConfig;
import com.moneyminder.global.exception.ResultCode;
import java.math.BigInteger;
import java.time.LocalDate;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;

@SpringBootTest
class AutoShareRuleServiceTest {

    private static final Long JIMIN = 9201L;
    private static final Long MINSU = 9202L;
    private static final Long STRANGER = 9203L;

    @Autowired
    private AutoShareRuleUseCase autoShareRuleUseCase;

    @Autowired
    private AutoShareRuleQuery autoShareRuleQuery;

    @Autowired
    private RecordShareUseCase recordShareUseCase;

    @Autowired
    private ShareFixture fixture;

    @Autowired
    private DatabaseCleanup databaseCleanup;

    private final LocalDate today = LocalDate.now(ClockConfig.SERVICE_ZONE);
    private Long groupId;
    private Long otherGroupId;
    private String expense;
    private Long card;

    @BeforeEach
    void setUp() {
        databaseCleanup.execute();
        groupId = fixture.group(JIMIN, MINSU);
        otherGroupId = fixture.group(JIMIN);
        expense = fixture.category(JIMIN, CategoryType.EXPENSE);
        card = fixture.card(JIMIN);
    }

    @DisplayName("이번 달도 함께 공유하면 수입 · 확인 대기 · 끈 기록 · 이미 공유한 기록 · 지난달 · 다른 카드는 빼고 공유한다.")
    @Test
    void whenIncludeThisMonth_thenOnlyUnsharedReviewedThisMonth() {
        Long target = fixture.record(JIMIN, expense, card, today, 10_000, false);
        Long pending = fixture.record(JIMIN, expense, card, today, 20_000, true);
        Long optedOut = fixture.record(JIMIN, expense, card, today, 30_000, false);
        Long sharedElsewhere = fixture.record(JIMIN, expense, card, today, 40_000, false);
        Long lastMonth = fixture.record(JIMIN, expense, card, today.minusMonths(1), 50_000, false);
        Long otherCard = fixture.record(JIMIN, expense, fixture.card(JIMIN), today, 60_000, false);
        Long refund = fixture.record(JIMIN, fixture.category(JIMIN, CategoryType.INCOME), card, today, 70_000, false);
        recordShareUseCase.share(공유(optedOut, otherGroupId));
        recordShareUseCase.optOut(RecordShareServiceRecordReq.builder().accountId(optedOut).userId(JIMIN).build());
        recordShareUseCase.share(공유(sharedElsewhere, otherGroupId));

        AutoSharePreviewRes preview = autoShareRuleQuery.getPreview(미리보기(JIMIN, groupId));
        AutoShareRuleRes rule = autoShareRuleUseCase.turnOn(켜기(JIMIN, groupId, true));

        assertThat(preview.count()).isEqualTo(1);
        assertThat(preview.totalAmount()).isEqualTo(BigInteger.valueOf(10_000));
        assertThat(rule.sharedThisMonth()).isEqualTo(1);
        assertThat(fixture.shareOf(target)).containsEntry("group_id", groupId).containsEntry("via", "RULE");
        assertThat(fixture.shareCount(pending)).isZero();
        assertThat(fixture.shareOf(optedOut)).containsEntry("state", "OPTED_OUT");
        assertThat(fixture.shareOf(sharedElsewhere)).containsEntry("group_id", otherGroupId);
        assertThat(fixture.shareCount(lastMonth)).isZero();
        assertThat(fixture.shareCount(otherCard)).isZero();
        assertThat(fixture.shareCount(refund)).isZero();
        assertThat(autoShareRuleQuery.getPreview(미리보기(JIMIN, groupId)).count()).isZero();
    }

    @DisplayName("이번 달을 고르지 않으면 규칙만 켜고 지난 기록은 공유하지 않는다.")
    @Test
    void whenNotIncludeThisMonth_thenRuleOnly() {
        Long existing = fixture.record(JIMIN, expense, card, today, 10_000, false);

        AutoShareRuleRes rule = autoShareRuleUseCase.turnOn(켜기(JIMIN, groupId, false));

        assertThat(rule.sharedThisMonth()).isZero();
        assertThat(rule.groupId()).isEqualTo(groupId);
        assertThat(fixture.ruleCount(card)).isEqualTo(1);
        assertThat(fixture.shareCount(existing)).isZero();
    }

    @DisplayName("다시 켜면 같은 규칙의 그룹만 바뀌고, 이미 공유한 기록은 그대로다.")
    @Test
    void whenTurnOnAgain_thenGroupChanged() {
        Long existing = fixture.record(JIMIN, expense, card, today, 10_000, false);
        autoShareRuleUseCase.turnOn(켜기(JIMIN, groupId, true));

        AutoShareRuleRes moved = autoShareRuleUseCase.turnOn(켜기(JIMIN, otherGroupId, true));

        assertThat(moved.groupId()).isEqualTo(otherGroupId);
        assertThat(moved.sharedThisMonth()).isZero();
        assertThat(fixture.ruleCount(card)).isEqualTo(1);
        assertThat(fixture.shareOf(existing)).containsEntry("group_id", groupId);
    }

    @DisplayName("규칙을 꺼도 이미 공유한 기록은 남고, 두 번 꺼도 된다.")
    @Test
    void whenTurnOff_thenRuleGoneSharesStay() {
        Long existing = fixture.record(JIMIN, expense, card, today, 10_000, false);
        autoShareRuleUseCase.turnOn(켜기(JIMIN, groupId, true));

        autoShareRuleUseCase.turnOff(끄기(JIMIN));
        autoShareRuleUseCase.turnOff(끄기(JIMIN));

        assertThat(fixture.ruleCount(card)).isZero();
        assertThat(fixture.shareOf(existing)).containsEntry("state", "SHARED");
    }

    @DisplayName("규칙 상태는 꺼져 있으면 빈 값, 켜져 있으면 그룹 이름까지 보여준다.")
    @Test
    void whenGetRule_thenState() {
        AutoShareRuleStateRes off = autoShareRuleQuery.getRule(끄기(JIMIN));
        autoShareRuleUseCase.turnOn(켜기(JIMIN, groupId, false));
        AutoShareRuleStateRes on = autoShareRuleQuery.getRule(끄기(JIMIN));

        assertThat(off.enabled()).isFalse();
        assertThat(off.paymentMethodId()).isEqualTo(card);
        assertThat(off.groupId()).isNull();
        assertThat(off.groupName()).isNull();
        assertThat(on.enabled()).isTrue();
        assertThat(on.groupId()).isEqualTo(groupId);
        assertThat(on.groupName()).isEqualTo("그룹" + JIMIN);
        assertThatThrownBy(() -> autoShareRuleQuery.getRule(끄기(MINSU)))
                .extracting("resultCode").isEqualTo(ResultCode.PAYMENT_METHOD_FORBIDDEN);
    }

    @DisplayName("남의 카드에는 규칙을 켜거나 끄거나 미리 볼 수 없고, 멤버가 아닌 그룹으로는 켤 수 없다.")
    @Test
    void whenNotOwnerOrNotMember_thenRejected() {
        Long strangerGroup = fixture.group(STRANGER);

        assertThatThrownBy(() -> autoShareRuleUseCase.turnOn(켜기(MINSU, groupId, false)))
                .extracting("resultCode").isEqualTo(ResultCode.PAYMENT_METHOD_FORBIDDEN);
        assertThatThrownBy(() -> autoShareRuleUseCase.turnOff(끄기(MINSU)))
                .extracting("resultCode").isEqualTo(ResultCode.PAYMENT_METHOD_FORBIDDEN);
        assertThatThrownBy(() -> autoShareRuleQuery.getPreview(미리보기(MINSU, groupId)))
                .extracting("resultCode").isEqualTo(ResultCode.PAYMENT_METHOD_FORBIDDEN);
        assertThatThrownBy(() -> autoShareRuleUseCase.turnOn(켜기(JIMIN, strangerGroup, false)))
                .extracting("resultCode").isEqualTo(ResultCode.SHARE_GROUP_NOT_FOUND);
        assertThatThrownBy(() -> autoShareRuleQuery.getPreview(미리보기(JIMIN, strangerGroup)))
                .extracting("resultCode").isEqualTo(ResultCode.SHARE_GROUP_NOT_FOUND);
        assertThat(fixture.ruleCount(card)).isZero();
    }

    private RecordShareServiceShareReq 공유(Long accountId, Long groupId) {
        return RecordShareServiceShareReq.builder().accountId(accountId).userId(JIMIN).groupId(groupId).build();
    }

    private AutoShareRuleServiceTurnOnReq 켜기(Long userId, Long groupId, boolean includeThisMonth) {
        return AutoShareRuleServiceTurnOnReq.builder()
                .paymentMethodId(card).userId(userId).groupId(groupId).includeThisMonth(includeThisMonth).build();
    }

    private AutoShareRuleServiceCardReq 끄기(Long userId) {
        return AutoShareRuleServiceCardReq.builder().paymentMethodId(card).userId(userId).build();
    }

    private AutoShareRuleServicePreviewReq 미리보기(Long userId, Long groupId) {
        return AutoShareRuleServicePreviewReq.builder().paymentMethodId(card).userId(userId).groupId(groupId).build();
    }
}

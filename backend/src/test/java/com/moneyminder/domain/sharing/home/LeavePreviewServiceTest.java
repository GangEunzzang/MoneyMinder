package com.moneyminder.domain.sharing.home;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import com.moneyminder.DatabaseCleanup;
import com.moneyminder.domain.ledger.category.domain.type.DefaultCategory;
import com.moneyminder.domain.sharing.home.application.port.in.LeavePreviewQuery;
import com.moneyminder.domain.sharing.home.application.port.in.dto.request.LeavePreviewServiceReq;
import com.moneyminder.domain.sharing.home.application.port.in.dto.response.LeavePreviewRes;
import com.moneyminder.domain.sharing.share.ShareFixture;
import com.moneyminder.domain.sharing.share.application.port.in.AutoShareRuleUseCase;
import com.moneyminder.domain.sharing.share.application.port.in.RecordShareUseCase;
import com.moneyminder.domain.sharing.share.application.port.in.dto.request.AutoShareRuleServiceTurnOnReq;
import com.moneyminder.domain.sharing.share.application.port.in.dto.request.RecordShareServiceRecordReq;
import com.moneyminder.domain.sharing.share.application.port.in.dto.request.RecordShareServiceShareReq;
import com.moneyminder.global.exception.ResultCode;
import java.math.BigInteger;
import java.time.LocalDate;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;

@SpringBootTest
class LeavePreviewServiceTest {

    private static final Long JIMIN = 9401L;
    private static final Long MINSU = 9402L;
    private static final Long SUJIN = 9403L;
    private static final Long STRANGER = 9404L;

    @Autowired
    private LeavePreviewQuery leavePreviewQuery;

    @Autowired
    private RecordShareUseCase recordShareUseCase;

    @Autowired
    private AutoShareRuleUseCase autoShareRuleUseCase;

    @Autowired
    private ShareFixture fixture;

    @Autowired
    private DatabaseCleanup databaseCleanup;

    private Long groupId;
    private String food;

    @BeforeEach
    void setUp() {
        databaseCleanup.execute();
        groupId = fixture.group(JIMIN, MINSU, SUJIN);
        food = fixture.defaultCategory(DefaultCategory.FOOD);
    }

    @DisplayName("나가면 빠지는 것은 지금 공유 중인 지출 전체 기간의 건수 · 합계, 공유한 자산, 이 그룹으로 가는 자동 공유 카드다."
            + " 수입 · 공유 뺀 기록 · 다른 그룹 · 다른 멤버의 것은 세지 않는다.")
    @Test
    void whenPreview_thenCountsOnlyWhatLeavesWithTarget() {
        Long otherGroup = fixture.group(JIMIN);
        share(JIMIN, food, 100_000, LocalDate.of(2025, 3, 2), groupId);
        share(JIMIN, food, 682_400, LocalDate.of(2026, 12, 10), groupId);
        share(JIMIN, fixture.defaultCategory(DefaultCategory.SALARY), 3_000_000, LocalDate.of(2026, 12, 1), groupId);
        recordShareUseCase.optOut(RecordShareServiceRecordReq.builder()
                .accountId(share(JIMIN, food, 50_000, LocalDate.of(2026, 12, 3), groupId)).userId(JIMIN).build());
        share(JIMIN, food, 70_000, LocalDate.of(2026, 12, 4), otherGroup);
        share(MINSU, food, 9_000, LocalDate.of(2026, 12, 5), groupId);
        fixture.shareAsset(JIMIN, fixture.asset(JIMIN, "파킹통장", 1_000_000), groupId);
        fixture.shareAsset(JIMIN, fixture.asset(JIMIN, "다른 그룹 통장", 1_000_000), otherGroup);
        turnOn(JIMIN, groupId);
        turnOn(JIMIN, otherGroup);

        LeavePreviewRes preview = leavePreviewQuery.getPreview(request(JIMIN, JIMIN));

        assertThat(preview.sharedExpenseCount()).isEqualTo(2);
        assertThat(preview.sharedExpenseTotal()).isEqualTo(BigInteger.valueOf(782_400));
        assertThat(preview.sharedAssetCount()).isEqualTo(1);
        assertThat(preview.autoShareCardCount()).isEqualTo(1);
    }

    @DisplayName("관리자가 나가거나 내보내지면 다음으로 먼저 들어온 멤버가 관리자를 맡고, 멤버가 빠질 땐 관리자 줄이 없다.")
    @Test
    void whenAdminLeaves_thenNextAdminIsEldestRemaining() {
        LeavePreviewRes adminLeaves = leavePreviewQuery.getPreview(request(JIMIN, JIMIN));
        LeavePreviewRes memberLeaves = leavePreviewQuery.getPreview(request(SUJIN, SUJIN));
        LeavePreviewRes kicked = leavePreviewQuery.getPreview(request(JIMIN, MINSU));

        assertThat(adminLeaves.nextAdminName()).isEqualTo("사용자 9402");
        assertThat(adminLeaves.groupWillBeDeleted()).isFalse();
        assertThat(memberLeaves.nextAdminName()).isNull();
        assertThat(kicked.nextAdminName()).isNull();
        assertThat(kicked.sharedExpenseCount()).isZero();
        assertThat(kicked.sharedExpenseTotal()).isEqualTo(BigInteger.ZERO);
    }

    @DisplayName("혼자 남은 멤버가 나가면 그룹이 지워지고, 맡을 관리자는 없다.")
    @Test
    void whenLastMember_thenGroupWillBeDeleted() {
        Long alone = fixture.group(STRANGER);

        LeavePreviewRes preview = leavePreviewQuery.getPreview(LeavePreviewServiceReq.builder()
                .groupId(alone).requesterId(STRANGER).targetUserId(STRANGER).build());

        assertThat(preview.groupWillBeDeleted()).isTrue();
        assertThat(preview.nextAdminName()).isNull();
    }

    @DisplayName("다른 멤버의 미리보기는 관리자만 보고, 멤버가 아니면 없는 그룹 · 없는 대상이면 없는 멤버다.")
    @Test
    void whenNotAllowed_thenRejected() {
        assertThatThrownBy(() -> leavePreviewQuery.getPreview(request(MINSU, SUJIN)))
                .extracting("resultCode").isEqualTo(ResultCode.SHARE_GROUP_ADMIN_ONLY);
        assertThatThrownBy(() -> leavePreviewQuery.getPreview(request(STRANGER, STRANGER)))
                .extracting("resultCode").isEqualTo(ResultCode.SHARE_GROUP_NOT_FOUND);
        assertThatThrownBy(() -> leavePreviewQuery.getPreview(request(JIMIN, STRANGER)))
                .extracting("resultCode").isEqualTo(ResultCode.SHARE_GROUP_MEMBER_NOT_FOUND);
    }

    private Long share(Long userId, String categoryCode, long amount, LocalDate date, Long group) {
        Long accountId = fixture.record(userId, categoryCode, null, date, amount, false);
        recordShareUseCase.share(RecordShareServiceShareReq.builder()
                .accountId(accountId).userId(userId).groupId(group).build());

        return accountId;
    }

    private void turnOn(Long userId, Long group) {
        autoShareRuleUseCase.turnOn(AutoShareRuleServiceTurnOnReq.builder()
                .paymentMethodId(fixture.card(userId)).userId(userId).groupId(group).build());
    }

    private LeavePreviewServiceReq request(Long requesterId, Long targetUserId) {
        return LeavePreviewServiceReq.builder()
                .groupId(groupId).requesterId(requesterId).targetUserId(targetUserId).build();
    }
}

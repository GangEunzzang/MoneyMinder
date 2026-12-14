package com.moneyminder.domain.sharing.home;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.assertj.core.api.Assertions.tuple;

import com.moneyminder.DatabaseCleanup;
import com.moneyminder.domain.ledger.category.domain.type.DefaultCategory;
import com.moneyminder.domain.sharing.budget.application.port.in.GroupBudgetUseCase;
import com.moneyminder.domain.sharing.budget.application.port.in.dto.request.GroupBudgetServiceSetReq;
import com.moneyminder.domain.sharing.budget.application.port.out.BudgetGroupReader;
import com.moneyminder.domain.sharing.budget.application.port.out.GroupBudgetRepository;
import com.moneyminder.domain.sharing.budget.application.port.out.SharedRecordReader;
import com.moneyminder.domain.sharing.budget.application.service.GroupBudgetService;
import com.moneyminder.domain.sharing.home.adapter.out.budget.HomeBudgetReaderAdapter;
import com.moneyminder.domain.sharing.home.application.port.in.GroupHomeQuery;
import com.moneyminder.domain.sharing.home.application.port.in.dto.request.GroupHomeServiceMonthReq;
import com.moneyminder.domain.sharing.home.application.port.in.dto.response.GroupAssetRes;
import com.moneyminder.domain.sharing.home.application.port.in.dto.response.GroupCardRes;
import com.moneyminder.domain.sharing.home.application.port.in.dto.response.GroupHomeRes;
import com.moneyminder.domain.sharing.home.application.port.in.dto.response.GroupMemberRes;
import com.moneyminder.domain.sharing.home.application.port.in.dto.response.GroupRecordRes;
import com.moneyminder.domain.sharing.home.application.port.in.dto.response.MyShareGroupRes;
import com.moneyminder.domain.sharing.home.application.port.out.HomeGroupReader;
import com.moneyminder.domain.sharing.home.application.port.out.HomeShareReader;
import com.moneyminder.domain.sharing.home.application.service.GroupHomeService;
import com.moneyminder.domain.sharing.share.ShareFixture;
import com.moneyminder.domain.sharing.share.application.port.in.AutoShareRuleUseCase;
import com.moneyminder.domain.sharing.share.application.port.in.RecordShareUseCase;
import com.moneyminder.domain.sharing.share.application.port.in.dto.request.AutoShareRuleServiceTurnOnReq;
import com.moneyminder.domain.sharing.share.application.port.in.dto.request.RecordShareServiceShareReq;
import com.moneyminder.global.config.ClockConfig;
import com.moneyminder.global.exception.ResultCode;
import java.math.BigInteger;
import java.time.Clock;
import java.time.YearMonth;
import java.time.ZonedDateTime;
import java.util.List;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.jdbc.core.JdbcTemplate;

@SpringBootTest
class GroupHomeServiceTest {

    private static final Long JIMIN = 9301L;
    private static final Long MINSU = 9302L;
    private static final Long STRANGER = 9303L;
    private static final YearMonth DECEMBER = YearMonth.of(2026, 12);
    private static final Clock DECEMBER_11 = Clock.fixed(
            ZonedDateTime.of(2026, 12, 11, 9, 0, 0, 0, ClockConfig.SERVICE_ZONE).toInstant(), ClockConfig.SERVICE_ZONE);

    @Autowired
    private HomeGroupReader homeGroupReader;

    @Autowired
    private HomeShareReader homeShareReader;

    @Autowired
    private GroupBudgetRepository budgetRepository;

    @Autowired
    private BudgetGroupReader budgetGroupReader;

    @Autowired
    private SharedRecordReader budgetRecordReader;

    @Autowired
    private GroupBudgetUseCase groupBudgetUseCase;

    @Autowired
    private RecordShareUseCase recordShareUseCase;

    @Autowired
    private AutoShareRuleUseCase autoShareRuleUseCase;

    @Autowired
    private ShareFixture fixture;

    @Autowired
    private DatabaseCleanup databaseCleanup;

    @Autowired
    private JdbcTemplate jdbcTemplate;

    private GroupHomeQuery onDecember11;
    private Long groupId;
    private String food;

    @BeforeEach
    void setUp() {
        databaseCleanup.execute();
        GroupBudgetService budgetOnDecember11 = new GroupBudgetService(budgetRepository, budgetGroupReader,
                budgetRecordReader, DECEMBER_11);
        onDecember11 = new GroupHomeService(homeGroupReader, homeShareReader,
                new HomeBudgetReaderAdapter(budgetOnDecember11), DECEMBER_11);
        groupId = fixture.group(JIMIN, MINSU);
        food = fixture.defaultCategory(DefaultCategory.FOOD);
    }

    @DisplayName("그룹 홈은 이름 · 멤버 · 내 역할 · 예산 · 최근 지출 5건 · 내 자동 공유 카드를 주고, 공유한 자산은 빈 목록이다.")
    @Test
    void whenHome_thenScreenFields() {
        Long card = fixture.card(JIMIN);
        autoShareRuleUseCase.turnOn(AutoShareRuleServiceTurnOnReq.builder()
                .paymentMethodId(card).userId(JIMIN).groupId(groupId).build());
        fixture.card(JIMIN);
        set(groupId, DECEMBER, 1_500_000);
        for (int day = 1; day <= 6; day++) {
            share(day % 2 == 0 ? JIMIN : MINSU, food, 10_000L * day, day);
        }
        share(JIMIN, fixture.defaultCategory(DefaultCategory.SALARY), 30_000, 7);

        GroupHomeRes mine = onDecember11.getHome(monthRequest(JIMIN));
        GroupHomeRes theirs = onDecember11.getHome(monthRequest(MINSU));

        assertThat(mine.name()).isEqualTo("그룹" + JIMIN);
        assertThat(mine.myRole()).isEqualTo("ADMIN");
        assertThat(mine.memberCount()).isEqualTo(2);
        assertThat(mine.members()).extracting(GroupMemberRes::userId, GroupMemberRes::role)
                .containsExactly(tuple(JIMIN, "ADMIN"), tuple(MINSU, "MEMBER"));
        assertThat(mine.budget().spent()).isEqualTo(BigInteger.valueOf(210_000));
        assertThat(mine.budget().remaining()).isEqualTo(BigInteger.valueOf(1_290_000));
        assertThat(mine.budget().percentUsed()).isEqualTo(14);
        assertThat(mine.budget().daysLeft()).isEqualTo(21);
        assertThat(mine.recentExpenses()).extracting(GroupRecordRes::transactionDate)
                .containsExactly(DECEMBER.atDay(6), DECEMBER.atDay(5), DECEMBER.atDay(4), DECEMBER.atDay(3),
                        DECEMBER.atDay(2));
        assertThat(mine.recentExpenses()).extracting(GroupRecordRes::categoryType).containsOnly("EXPENSE");
        assertThat(mine.autoShareCards()).extracting(GroupCardRes::paymentMethodId).containsExactly(card);
        assertThat(mine.sharedAssets()).isEmpty();
        assertThat(theirs.myRole()).isEqualTo("MEMBER");
        assertThat(theirs.autoShareCards()).isEmpty();
    }

    @DisplayName("공유한 자산은 지금 멤버의 것만 먼저 들어온 멤버 순 · 자산 순으로 주인 이름과 함께 나오고, 합계는 없다.")
    @Test
    void whenAssetsShared_thenOrderedByOwnerSeniority() {
        Long minsuFirst = fixture.asset(MINSU, "민수 청약통장", 3_000_000);
        Long jiminSecond = fixture.asset(JIMIN, "지민 파킹통장", 1_240_000);
        Long jiminThird = fixture.asset(JIMIN, "지민 적금", 8_400_000);
        Long notShared = fixture.asset(JIMIN, "비상금", 500_000);
        fixture.shareAsset(MINSU, minsuFirst, groupId);
        fixture.shareAsset(JIMIN, jiminThird, groupId);
        fixture.shareAsset(JIMIN, jiminSecond, groupId);
        Long leftBehind = fixture.asset(STRANGER, "나간 사람 통장", 100);
        jdbcTemplate.update("insert into asset_share (asset_id, group_id, user_id, create_time)"
                + " values (?, ?, ?, current_timestamp)", leftBehind, groupId, STRANGER);

        GroupHomeRes home = onDecember11.getHome(monthRequest(MINSU));

        assertThat(home.sharedAssets()).extracting(GroupAssetRes::assetId)
                .containsExactly(jiminSecond, jiminThird, minsuFirst)
                .doesNotContain(notShared, leftBehind);
        assertThat(home.sharedAssets()).extracting(GroupAssetRes::ownerUserId).containsExactly(JIMIN, JIMIN, MINSU);
        assertThat(home.sharedAssets()).extracting(GroupAssetRes::ownerName).doesNotContainNull();
        assertThat(home.sharedAssets().get(0).amount()).isEqualTo(BigInteger.valueOf(1_240_000));
        assertThat(home.sharedAssets().get(0).kind()).isEqualTo("BANK");
    }

    @DisplayName("예산이 없는 그룹 홈은 쓴 돈만 보이고 최근 지출은 비어 있으며, 멤버가 아니면 없는 그룹이다.")
    @Test
    void whenHomeWithoutBudget_thenSpentOnly() {
        GroupHomeRes home = onDecember11.getHome(monthRequest(JIMIN));

        assertThat(home.budget().amount()).isNull();
        assertThat(home.budget().remaining()).isNull();
        assertThat(home.budget().spent()).isEqualTo(BigInteger.ZERO);
        assertThat(home.budget().daysLeft()).isEqualTo(21);
        assertThat(home.recentExpenses()).isEmpty();
        assertThatThrownBy(() -> onDecember11.getHome(monthRequest(STRANGER)))
                .extracting("resultCode").isEqualTo(ResultCode.SHARE_GROUP_NOT_FOUND);
    }

    @DisplayName("내 그룹 목록은 이번 달 예산이 있는 그룹만 남은 예산을 주고, 지난달 예산이나 수입은 셈에 넣지 않는다.")
    @Test
    void whenMyGroups_thenRemainingOrNull() {
        Long noBudget = fixture.group(JIMIN);
        Long otherGroup = fixture.group(STRANGER);
        set(groupId, DECEMBER, 1_500_000);
        set(noBudget, DECEMBER.minusMonths(1), 10);
        share(MINSU, food, 750_000, 3);
        share(JIMIN, fixture.defaultCategory(DefaultCategory.SALARY), 30_000, 4);
        Long elsewhere = fixture.record(STRANGER, food, null, DECEMBER.atDay(4), 5_000, false);
        recordShareUseCase.share(RecordShareServiceShareReq.builder()
                .accountId(elsewhere).userId(STRANGER).groupId(otherGroup).build());

        List<MyShareGroupRes> groups = onDecember11.getMyGroups(JIMIN);

        assertThat(groups).extracting(MyShareGroupRes::groupId).containsExactly(groupId, noBudget);
        assertThat(groups.get(0).remainingBudget()).isEqualTo(BigInteger.valueOf(750_000));
        assertThat(groups.get(0).memberCount()).isEqualTo(2);
        assertThat(groups.get(0).myRole()).isEqualTo("ADMIN");
        assertThat(groups.get(1).remainingBudget()).isNull();
        assertThat(onDecember11.getMyGroups(MINSU).get(0).remainingBudget()).isEqualTo(BigInteger.valueOf(750_000));
        assertThat(onDecember11.getMyGroups(9999L)).isEmpty();
    }

    private void set(Long group, YearMonth month, long amount) {
        groupBudgetUseCase.set(GroupBudgetServiceSetReq.builder()
                .groupId(group).adminId(JIMIN).month(month).amount(BigInteger.valueOf(amount)).build());
    }

    private void share(Long userId, String categoryCode, long amount, int day) {
        Long accountId = fixture.record(userId, categoryCode, null, DECEMBER.atDay(day), amount, false);
        recordShareUseCase.share(RecordShareServiceShareReq.builder()
                .accountId(accountId).userId(userId).groupId(groupId).build());
    }

    private GroupHomeServiceMonthReq monthRequest(Long userId) {
        return GroupHomeServiceMonthReq.builder().groupId(groupId).userId(userId).month(DECEMBER).build();
    }
}

package com.moneyminder.domain.sharing.budget;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import com.moneyminder.DatabaseCleanup;
import com.moneyminder.domain.ledger.category.domain.type.CategoryType;
import com.moneyminder.domain.ledger.category.domain.type.DefaultCategory;
import com.moneyminder.domain.sharing.budget.application.port.in.GroupBudgetQuery;
import com.moneyminder.domain.sharing.budget.application.port.in.GroupBudgetUseCase;
import com.moneyminder.domain.sharing.budget.application.port.in.dto.request.GroupBudgetServiceClearReq;
import com.moneyminder.domain.sharing.budget.application.port.in.dto.request.GroupBudgetServiceMonthReq;
import com.moneyminder.domain.sharing.budget.application.port.in.dto.request.GroupBudgetServiceRemainingReq;
import com.moneyminder.domain.sharing.budget.application.port.in.dto.request.GroupBudgetServiceSetReq;
import com.moneyminder.domain.sharing.budget.application.port.in.dto.request.GroupBudgetServiceStatusReq;
import com.moneyminder.domain.sharing.budget.application.port.in.dto.response.BudgetStatusRes;
import com.moneyminder.domain.sharing.budget.application.port.in.dto.response.CategoryUsageRes;
import com.moneyminder.domain.sharing.budget.application.port.in.dto.response.GroupBudgetRemainingRes;
import com.moneyminder.domain.sharing.budget.application.port.in.dto.response.GroupBudgetUsageRes;
import com.moneyminder.domain.sharing.budget.application.port.out.BudgetGroupReader;
import com.moneyminder.domain.sharing.budget.application.port.out.GroupBudgetRepository;
import com.moneyminder.domain.sharing.budget.application.port.out.SharedRecordReader;
import com.moneyminder.domain.sharing.budget.application.service.GroupBudgetService;
import com.moneyminder.domain.sharing.share.ShareFixture;
import com.moneyminder.domain.sharing.share.application.port.in.RecordShareUseCase;
import com.moneyminder.domain.sharing.share.application.port.in.dto.request.RecordShareServiceShareReq;
import com.moneyminder.global.config.ClockConfig;
import com.moneyminder.global.exception.ResultCode;
import java.math.BigInteger;
import java.time.Clock;
import java.time.YearMonth;
import java.time.ZonedDateTime;
import java.util.List;
import java.util.Map;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.jdbc.core.JdbcTemplate;

@SpringBootTest
class GroupBudgetServiceTest {

    private static final Long JIMIN = 9201L;
    private static final Long MINSU = 9202L;
    private static final Long STRANGER = 9203L;
    private static final YearMonth DECEMBER = YearMonth.of(2026, 12);
    private static final Clock DECEMBER_11 = Clock.fixed(
            ZonedDateTime.of(2026, 12, 11, 9, 0, 0, 0, ClockConfig.SERVICE_ZONE).toInstant(), ClockConfig.SERVICE_ZONE);

    @Autowired
    private GroupBudgetUseCase groupBudgetUseCase;

    @Autowired
    private GroupBudgetRepository budgetRepository;

    @Autowired
    private BudgetGroupReader groupReader;

    @Autowired
    private SharedRecordReader recordReader;

    @Autowired
    private RecordShareUseCase recordShareUseCase;

    @Autowired
    private ShareFixture fixture;

    @Autowired
    private JdbcTemplate jdbcTemplate;

    @Autowired
    private DatabaseCleanup databaseCleanup;

    private GroupBudgetQuery onDecember11;
    private Long groupId;
    private String food;
    private String living;

    @BeforeEach
    void setUp() {
        databaseCleanup.execute();
        onDecember11 = new GroupBudgetService(budgetRepository, groupReader, recordReader, DECEMBER_11);
        groupId = fixture.group(JIMIN, MINSU);
        food = fixture.defaultCategory(DefaultCategory.FOOD);
        living = fixture.defaultCategory(DefaultCategory.LIVING_SUPPLIES);
    }

    @DisplayName("관리자가 예산을 정하고 다시 정하면 같은 달 한 행의 금액만 바뀐다.")
    @Test
    void whenAdminSetsTwice_thenOneRowUpdated() {
        groupBudgetUseCase.set(setRequest(JIMIN, 1_000_000));
        groupBudgetUseCase.set(setRequest(JIMIN, 1_500_000));

        assertThat(budgetRepository.find(groupId, DECEMBER)).get()
                .extracting("amount").isEqualTo(BigInteger.valueOf(1_500_000));
        assertThat(jdbcTemplate.queryForObject("select count(*) from share_group_budget", Long.class)).isEqualTo(1);
    }

    @DisplayName("멤버는 예산을 정하거나 지울 수 없고, 멤버가 아니면 그룹이 없다고 답한다.")
    @Test
    void whenNotAdmin_thenRejected() {
        assertThatThrownBy(() -> groupBudgetUseCase.set(setRequest(MINSU, 1_000)))
                .extracting("resultCode").isEqualTo(ResultCode.SHARE_GROUP_ADMIN_ONLY);
        assertThatThrownBy(() -> groupBudgetUseCase.clear(clearRequest(MINSU)))
                .extracting("resultCode").isEqualTo(ResultCode.SHARE_GROUP_ADMIN_ONLY);
        assertThatThrownBy(() -> groupBudgetUseCase.set(setRequest(STRANGER, 1_000)))
                .extracting("resultCode").isEqualTo(ResultCode.SHARE_GROUP_NOT_FOUND);
        assertThatThrownBy(() -> onDecember11.getUsage(monthRequest(STRANGER)))
                .extracting("resultCode").isEqualTo(ResultCode.SHARE_GROUP_NOT_FOUND);
        assertThat(budgetRepository.find(groupId, DECEMBER)).isEmpty();
    }

    @DisplayName("예산을 지우면 금액 · 남은 예산 · 비율이 비고, 없는 예산을 지워도 그대로 성공한다.")
    @Test
    void whenCleared_thenNullBudget() {
        groupBudgetUseCase.set(setRequest(JIMIN, 1_000_000));

        groupBudgetUseCase.clear(clearRequest(JIMIN));
        groupBudgetUseCase.clear(clearRequest(JIMIN));
        GroupBudgetUsageRes usage = onDecember11.getUsage(monthRequest(MINSU));

        assertThat(usage.budget().amount()).isNull();
        assertThat(usage.budget().remaining()).isNull();
        assertThat(usage.budget().percentUsed()).isNull();
        assertThat(usage.budget().spent()).isEqualTo(BigInteger.ZERO);
    }

    @DisplayName("예산 화면은 공유한 지출만 쓴 돈으로 치고, 수입은 따로 보이며, 남은 날은 오늘을 넣어 센다.")
    @Test
    void whenUsage_thenExpensesOnlyAndDaysLeft() {
        String salary = fixture.defaultCategory(DefaultCategory.SALARY);
        String pet = fixture.category(MINSU, CategoryType.EXPENSE);
        groupBudgetUseCase.set(setRequest(JIMIN, 1_500_000));
        share(JIMIN, food, 186_400, 10);
        share(JIMIN, living, 319_500, 9);
        share(MINSU, food, 80_300, 8);
        share(MINSU, pet, 64_000, 8);
        share(JIMIN, salary, 30_000, 5);
        fixture.record(JIMIN, food, null, DECEMBER.atDay(3), 99_000, false);

        GroupBudgetUsageRes usage = onDecember11.getUsage(monthRequest(MINSU));

        assertThat(usage.myRole()).isEqualTo("MEMBER");
        assertThat(usage.budget().amount()).isEqualTo(BigInteger.valueOf(1_500_000));
        assertThat(usage.budget().spent()).isEqualTo(BigInteger.valueOf(650_200));
        assertThat(usage.budget().remaining()).isEqualTo(BigInteger.valueOf(849_800));
        assertThat(usage.budget().percentUsed()).isEqualTo(43);
        assertThat(usage.budget().daysLeft()).isEqualTo(21);
        assertThat(usage.sharedIncome()).isEqualTo(BigInteger.valueOf(30_000));
        assertThat(usage.expenseCount()).isEqualTo(4);
        assertThat(usage.categories()).extracting(CategoryUsageRes::categoryCode)
                .containsExactly(living, food, "OTHERS");
        assertThat(usage.categories()).extracting(CategoryUsageRes::count).containsExactly(1, 2, 1);
        assertThat(usage.categories()).extracting(CategoryUsageRes::percent).containsExactly(49, 41, 10);
    }

    @DisplayName("부르는 쪽이 넘긴 쓴 돈으로 예산 상태를 주고, 남은 예산은 예산이 있는 그룹만 준다.")
    @Test
    void whenStatusAndRemainings_thenFromGivenSpent() {
        Long noBudget = fixture.group(JIMIN);
        groupBudgetUseCase.set(setRequest(JIMIN, 1_500_000));

        BudgetStatusRes status = onDecember11.getStatus(GroupBudgetServiceStatusReq.builder()
                .groupId(groupId).month(DECEMBER).spent(BigInteger.valueOf(750_000)).build());
        BudgetStatusRes none = onDecember11.getStatus(GroupBudgetServiceStatusReq.builder()
                .groupId(noBudget).month(DECEMBER).spent(BigInteger.TEN).build());
        List<GroupBudgetRemainingRes> remainings = onDecember11.getRemainings(GroupBudgetServiceRemainingReq.builder()
                .month(DECEMBER)
                .spentByGroup(Map.of(groupId, BigInteger.valueOf(750_000), noBudget, BigInteger.TEN))
                .build());

        assertThat(status.remaining()).isEqualTo(BigInteger.valueOf(750_000));
        assertThat(status.percentUsed()).isEqualTo(50);
        assertThat(status.daysLeft()).isEqualTo(21);
        assertThat(none.amount()).isNull();
        assertThat(none.spent()).isEqualTo(BigInteger.TEN);
        assertThat(remainings).containsExactly(new GroupBudgetRemainingRes(groupId, BigInteger.valueOf(750_000)));
    }

    private void share(Long userId, String categoryCode, long amount, int day) {
        Long accountId = fixture.record(userId, categoryCode, null, DECEMBER.atDay(day), amount, false);
        recordShareUseCase.share(RecordShareServiceShareReq.builder()
                .accountId(accountId).userId(userId).groupId(groupId).build());
    }

    private GroupBudgetServiceSetReq setRequest(Long adminId, long amount) {
        return GroupBudgetServiceSetReq.builder()
                .groupId(groupId).adminId(adminId).month(DECEMBER).amount(BigInteger.valueOf(amount)).build();
    }

    private GroupBudgetServiceClearReq clearRequest(Long adminId) {
        return GroupBudgetServiceClearReq.builder().groupId(groupId).adminId(adminId).month(DECEMBER).build();
    }

    private GroupBudgetServiceMonthReq monthRequest(Long userId) {
        return GroupBudgetServiceMonthReq.builder().groupId(groupId).userId(userId).month(DECEMBER).build();
    }
}

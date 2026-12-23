package com.moneyminder.domain.sharing.home;

import static org.assertj.core.api.Assertions.assertThat;

import com.moneyminder.DatabaseCleanup;
import com.moneyminder.domain.ledger.accountbook.application.port.in.AccountBookQuery;
import com.moneyminder.domain.ledger.accountbook.application.port.in.AccountBookUseCase;
import com.moneyminder.domain.ledger.accountbook.application.port.in.dto.request.AccountBookServiceAutoRecordReq;
import com.moneyminder.domain.ledger.category.domain.type.CategoryType;
import com.moneyminder.domain.ledger.category.domain.type.DefaultCategory;
import com.moneyminder.domain.sharing.budget.application.port.in.GroupBudgetQuery;
import com.moneyminder.domain.sharing.budget.application.port.in.GroupBudgetUseCase;
import com.moneyminder.domain.sharing.budget.application.port.in.dto.request.GroupBudgetServiceMonthReq;
import com.moneyminder.domain.sharing.budget.application.port.in.dto.request.GroupBudgetServiceSetReq;
import com.moneyminder.domain.sharing.budget.application.port.in.dto.response.GroupBudgetUsageRes;
import com.moneyminder.domain.sharing.home.application.port.in.GroupHomeQuery;
import com.moneyminder.domain.sharing.home.application.port.in.LeavePreviewQuery;
import com.moneyminder.domain.sharing.home.application.port.in.dto.request.GroupHomeServiceMonthReq;
import com.moneyminder.domain.sharing.home.application.port.in.dto.request.LeavePreviewServiceReq;
import com.moneyminder.domain.sharing.home.application.port.in.dto.response.GroupHomeRes;
import com.moneyminder.domain.sharing.home.application.port.in.dto.response.LeavePreviewRes;
import com.moneyminder.domain.sharing.home.application.port.in.dto.response.MyShareGroupRes;
import com.moneyminder.domain.sharing.share.ShareFixture;
import com.moneyminder.domain.sharing.share.application.port.in.AutoShareRuleUseCase;
import com.moneyminder.domain.sharing.share.application.port.in.dto.request.AutoShareRuleServiceTurnOnReq;
import com.moneyminder.domain.sharing.share.application.port.out.RecordShareRepository;
import com.moneyminder.domain.sharing.share.domain.RecordShare;
import com.moneyminder.domain.sharing.share.domain.ShareableRecord;
import com.moneyminder.global.config.ClockConfig;
import jakarta.persistence.EntityManagerFactory;
import java.math.BigInteger;
import java.time.YearMonth;
import java.util.List;
import java.util.function.Supplier;
import java.util.stream.LongStream;
import org.hibernate.SessionFactory;
import org.hibernate.stat.Statistics;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.jdbc.core.JdbcTemplate;

@SpringBootTest(properties = "spring.jpa.properties.hibernate.generate_statistics=true")
class GroupHomeQueryCountTest {

    private static final int MEMBERS = 10;
    private static final int RECORDS_PER_MEMBER = 60;
    private static final int OTHER_GROUPS = 4;
    private static final int ASSETS_PER_MEMBER = 2;
    private static final int MAX_STATEMENTS = 12;
    private static final int HOME_MAX_STATEMENTS = MAX_STATEMENTS + 1;

    @Autowired
    private GroupBudgetQuery groupBudgetQuery;

    @Autowired
    private GroupHomeQuery groupHomeQuery;

    @Autowired
    private LeavePreviewQuery leavePreviewQuery;

    @Autowired
    private GroupBudgetUseCase groupBudgetUseCase;

    @Autowired
    private AutoShareRuleUseCase autoShareRuleUseCase;

    @Autowired
    private RecordShareRepository recordShareRepository;

    @Autowired
    private AccountBookUseCase accountBookUseCase;

    @Autowired
    private AccountBookQuery accountBookQuery;

    @Autowired
    private ShareFixture fixture;

    @Autowired
    private JdbcTemplate jdbcTemplate;

    @Autowired
    private EntityManagerFactory entityManagerFactory;

    @Autowired
    private DatabaseCleanup databaseCleanup;

    private final YearMonth month = YearMonth.now(ClockConfig.SERVICE_ZONE);
    private Long groupId;
    private Long admin;

    @BeforeEach
    void setUp() {
        databaseCleanup.execute();
        List<Long> members = LongStream.rangeClosed(9501, 9500 + MEMBERS).boxed().toList();
        admin = members.get(0);
        groupId = fixture.group(admin, members.subList(1, MEMBERS).toArray(Long[]::new));
        for (int i = 0; i < OTHER_GROUPS; i++) {
            Long other = fixture.group(admin);
            groupBudgetUseCase.set(setRequest(other, 100_000));
        }
        groupBudgetUseCase.set(setRequest(groupId, 50_000_000));
        autoShareRuleUseCase.turnOn(AutoShareRuleServiceTurnOnReq.builder()
                .paymentMethodId(fixture.card(admin)).userId(admin).groupId(groupId).build());

        String food = fixture.defaultCategory(DefaultCategory.FOOD);
        for (Long member : members) {
            String custom = fixture.category(member, CategoryType.EXPENSE);
            for (int i = 0; i < RECORDS_PER_MEMBER; i++) {
                accountBookUseCase.autoRecord(AccountBookServiceAutoRecordReq.builder()
                        .userId(member)
                        .categoryCode(i % 2 == 0 ? food : custom)
                        .amount(BigInteger.valueOf(1_000L + i))
                        .transactionDate(month.atDay(1 + i % 28))
                        .merchant("가게")
                        .occurrenceKey("r1." + i)
                        .build());
            }
        }
        for (Long member : members) {
            for (int i = 0; i < ASSETS_PER_MEMBER; i++) {
                fixture.shareAsset(member, fixture.asset(member, "자산" + i, 1_000_000L), groupId);
            }
        }
        fixture.awaitEvents();
        List<Long> ids = jdbcTemplate.queryForList("select id from account_book", Long.class);
        recordShareRepository.saveAll(accountBookQuery.findByIds(ids).stream()
                .map(record -> RecordShare.manual(ShareableRecord.builder()
                        .accountId(record.accountId())
                        .userId(record.userId())
                        .amount(record.amount())
                        .transactionDate(record.transactionDate())
                        .build(), groupId))
                .toList());
    }

    @DisplayName("멤버 10명 · 600건 · 공유 자산 20개인 그룹의 예산 화면 · 홈 · 내 그룹 목록 · 나가기 미리보기도 건수와 상관없이"
            + " 정해진 몇 번의 쿼리로 읽는다. 홈은 공유 자산(자산 공유 · 자산) 두 번이 더해진다.")
    @Test
    void whenReadScreens_thenConstantQueries() {
        GroupBudgetServiceMonthReq request = GroupBudgetServiceMonthReq.builder()
                .groupId(groupId).userId(admin).month(month).build();

        GroupBudgetUsageRes usage = measure("budget", () -> groupBudgetQuery.getUsage(request));
        long usageStatements = lastStatements;
        GroupHomeRes home = measure("home", () -> groupHomeQuery.getHome(GroupHomeServiceMonthReq.builder()
                .groupId(groupId).userId(admin).month(month).build()));
        long homeStatements = lastStatements;
        List<MyShareGroupRes> groups = measure("list", () -> groupHomeQuery.getMyGroups(admin));
        long listStatements = lastStatements;
        LeavePreviewRes preview = measure("leave-preview", () -> leavePreviewQuery.getPreview(
                LeavePreviewServiceReq.builder().groupId(groupId).requesterId(admin).targetUserId(admin).build()));
        long previewStatements = lastStatements;

        assertThat(usage.expenseCount()).isEqualTo(MEMBERS * RECORDS_PER_MEMBER);
        assertThat(usage.categories()).hasSize(2);
        assertThat(home.recentExpenses()).hasSize(5);
        assertThat(home.autoShareCards()).hasSize(1);
        assertThat(home.sharedAssets()).hasSize(MEMBERS * ASSETS_PER_MEMBER);
        assertThat(groups).hasSize(1 + OTHER_GROUPS);
        assertThat(groups.get(0).remainingBudget()).isEqualTo(BigInteger.valueOf(50_000_000)
                .subtract(usage.budget().spent()));
        assertThat(preview.sharedExpenseCount()).isEqualTo(RECORDS_PER_MEMBER);
        assertThat(preview.sharedAssetCount()).isEqualTo(ASSETS_PER_MEMBER);
        assertThat(preview.autoShareCardCount()).isEqualTo(1);
        assertThat(preview.nextAdminName()).isNotNull();
        assertThat(usageStatements).isLessThanOrEqualTo(MAX_STATEMENTS);
        assertThat(homeStatements).isLessThanOrEqualTo(HOME_MAX_STATEMENTS);
        assertThat(listStatements).isLessThanOrEqualTo(MAX_STATEMENTS);
        assertThat(previewStatements).isLessThanOrEqualTo(MAX_STATEMENTS);
    }

    private long lastStatements;

    private <T> T measure(String label, Supplier<T> read) {
        Statistics statistics = entityManagerFactory.unwrap(SessionFactory.class).getStatistics();
        statistics.clear();

        T result = read.get();

        lastStatements = statistics.getPrepareStatementCount();
        System.out.printf("[#225] %s: statements=%d%n", label, lastStatements);
        for (String query : statistics.getQueries()) {
            System.out.printf("[#225]   %s%n", query.replaceAll("\\s+", " "));
        }

        return result;
    }

    private GroupBudgetServiceSetReq setRequest(Long group, long amount) {
        return GroupBudgetServiceSetReq.builder()
                .groupId(group).adminId(admin).month(month).amount(BigInteger.valueOf(amount)).build();
    }
}

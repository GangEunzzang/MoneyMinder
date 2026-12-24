package com.moneyminder.domain.sharing.share;

import static org.assertj.core.api.Assertions.assertThat;

import com.moneyminder.DatabaseCleanup;
import com.moneyminder.domain.ledger.accountbook.application.port.in.AccountBookQuery;
import com.moneyminder.domain.ledger.accountbook.application.port.in.AccountBookUseCase;
import com.moneyminder.domain.ledger.accountbook.application.port.in.dto.request.AccountBookServiceAutoRecordReq;
import com.moneyminder.domain.ledger.category.domain.type.CategoryType;
import com.moneyminder.domain.sharing.share.application.port.in.RecordShareQuery;
import com.moneyminder.domain.sharing.share.application.port.in.dto.request.RecordShareServiceGroupMonthReq;
import com.moneyminder.domain.sharing.share.application.port.in.dto.response.SharedRecordRes;
import com.moneyminder.domain.sharing.share.application.port.out.RecordShareRepository;
import com.moneyminder.domain.sharing.share.domain.RecordShare;
import com.moneyminder.domain.sharing.share.domain.ShareableRecord;
import jakarta.persistence.EntityManagerFactory;
import java.math.BigInteger;
import java.time.LocalDate;
import java.time.YearMonth;
import java.util.ArrayList;
import java.util.List;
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
class ShareGroupRecordQueryCountTest {

    private static final int MEMBERS = 10;
    private static final int RECORDS_PER_MEMBER = 60;
    private static final YearMonth MONTH = YearMonth.of(2026, 11);

    @Autowired
    private RecordShareQuery recordShareQuery;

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

    private Long groupId;
    private Long admin;

    @BeforeEach
    void setUp() {
        databaseCleanup.execute();
        List<Long> members = LongStream.rangeClosed(9401, 9400 + MEMBERS).boxed().toList();
        admin = members.get(0);
        groupId = fixture.group(admin, members.subList(1, MEMBERS).toArray(Long[]::new));

        List<RecordShare> shares = new ArrayList<>();
        for (Long member : members) {
            String category = fixture.category(member, CategoryType.EXPENSE);
            for (int i = 0; i < RECORDS_PER_MEMBER; i++) {
                accountBookUseCase.autoRecord(AccountBookServiceAutoRecordReq.builder()
                        .userId(member)
                        .categoryCode(category)
                        .amount(BigInteger.valueOf(1_000L + i))
                        .transactionDate(MONTH.atDay(1 + i % 28))
                        .merchant("가게")
                        .occurrenceKey("r1." + i)
                        .build());
            }
        }
        fixture.awaitEvents();
        List<Long> ids = jdbcTemplate.queryForList("select id from account_book", Long.class);
        accountBookQuery.findByIds(ids).forEach(record -> shares.add(RecordShare.manual(ShareableRecord.builder()
                .accountId(record.accountId())
                .userId(record.userId())
                .amount(record.amount())
                .transactionDate(record.transactionDate())
                .build(), groupId)));
        shares.forEach(recordShareRepository::save);
    }

    @DisplayName("멤버 10명 · 600건인 그룹의 한 달 내역도 기록 수와 상관없이 정해진 몇 번의 쿼리로 읽는다.")
    @Test
    void whenReadGroupMonth_thenConstantQueries() {
        Statistics statistics = entityManagerFactory.unwrap(SessionFactory.class).getStatistics();
        statistics.clear();

        List<SharedRecordRes> records = recordShareQuery.getGroupRecords(RecordShareServiceGroupMonthReq.builder()
                .groupId(groupId).userId(admin).month(MONTH).build());

        long statements = statistics.getPrepareStatementCount();
        System.out.printf("[H1] group month read: records=%d, statements=%d%n", records.size(), statements);
        for (String query : statistics.getQueries()) {
            System.out.printf("[H1]   %s%n", query.replaceAll("\\s+", " "));
        }

        assertThat(records).hasSize(MEMBERS * RECORDS_PER_MEMBER);
        assertThat(records.get(0).transactionDate()).isEqualTo(LocalDate.of(2026, 11, 28));
        assertThat(statements).isLessThanOrEqualTo(6);
    }
}

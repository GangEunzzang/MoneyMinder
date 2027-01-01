package com.moneyminder;

import static org.assertj.core.api.Assertions.assertThat;

import com.moneyminder.domain.account.user.adapter.out.persistence.repository.UserJpaRepository;
import com.moneyminder.domain.account.user.application.port.in.dto.response.UserResult;
import com.moneyminder.domain.account.user.application.port.out.UserRepository;
import com.moneyminder.domain.account.user.application.service.UserService;
import com.moneyminder.domain.ledger.accountbook.application.port.in.AccountBookUseCase;
import com.moneyminder.domain.ledger.accountbook.application.port.in.dto.request.AccountBookServiceAutoRecordReq;
import com.moneyminder.domain.ledger.accountbook.domain.event.AccountBookEvent;
import com.moneyminder.global.event.CompletedEventPublicationCleaner;
import java.math.BigInteger;
import java.time.LocalDate;
import java.util.ArrayList;
import java.util.List;
import java.util.Map;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.test.context.TestConfiguration;
import org.springframework.context.annotation.Bean;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.modulith.events.CompletedEventPublications;
import org.springframework.modulith.events.EventPublication;
import org.springframework.transaction.event.TransactionalEventListener;

@SpringBootTest
class EventPublicationRegistryTest {

    private static final String EMAIL = "outbox@moneyminder.com";

    @Autowired
    private UserService userService;

    @Autowired
    private UserRepository userRepository;

    @Autowired
    private UserJpaRepository userJpaRepository;

    @Autowired
    private CompletedEventPublicationCleaner cleaner;

    @Autowired
    private JdbcTemplate jdbcTemplate;

    @Autowired
    private AccountBookUseCase accountBookUseCase;

    @Autowired
    private CompletedEventPublications completedEventPublications;

    @Autowired
    private RecordedListener recordedListener;

    @TestConfiguration
    static class ListenerConfig {

        @Bean
        RecordedListener recordedListener() {
            return new RecordedListener();
        }
    }

    static class RecordedListener {

        private final List<AccountBookEvent.Recorded> received = new ArrayList<>();

        @TransactionalEventListener
        void on(AccountBookEvent.Recorded event) {
            received.add(event);
        }

        List<AccountBookEvent.Recorded> received() {
            return received;
        }
    }

    @BeforeEach
    void setUp() {
        userJpaRepository.deleteAllInBatch();
        jdbcTemplate.update("delete from event_publication");
    }

    @DisplayName("커밋 뒤에 듣는 리스너가 있는 이벤트는 발행 기록에 남고, 기록에는 회원 식별자만 있다.")
    @Test
    void whenTransactionalListenerExists_thenPublicationStoredWithoutPersonalData() {
        UserResult user = userService.registerSocial(EMAIL, "기록", "google", "g-outbox");

        Map<String, Object> row = jdbcTemplate.queryForMap("select event_type, serialized_event from event_publication");

        assertThat(row.get("event_type"))
                .isEqualTo("com.moneyminder.domain.account.user.domain.event.UserEvent$Registered");
        assertThat((String) row.get("serialized_event"))
                .isEqualTo("{\"userId\":" + user.id() + "}")
                .doesNotContain(EMAIL, "기록");
    }

    @DisplayName("중첩 레코드 이벤트도 바이너리 이름으로 저장되고 같은 값으로 다시 읽힌다.")
    @Test
    void whenNestedRecordEvent_thenStoredAndReadBack() {
        accountBookUseCase.autoRecord(AccountBookServiceAutoRecordReq.builder()
                .userId(901L)
                .categoryCode("없는카테고리")
                .amount(BigInteger.valueOf(9_900))
                .transactionDate(LocalDate.of(2026, 12, 11))
                .merchant("구독")
                .build());

        AccountBookEvent.Recorded received = recordedListener.received().get(0);

        assertThat(jdbcTemplate.queryForList("select distinct event_type from event_publication", String.class))
                .containsExactly("com.moneyminder.domain.ledger.accountbook.domain.event.AccountBookEvent$Recorded");
        assertThat(completedEventPublications.findAll())
                .extracting(EventPublication::getEvent)
                .contains(received);
    }

    @DisplayName("전달을 마친 지 7일이 지난 기록만 지우고, 아직 전달하지 못한 기록은 오래돼도 남긴다.")
    @Test
    void whenClean_thenOnlyOldCompletedRemoved() {
        기록("old-done", -30, -8);
        기록("recent-done", -2, -1);
        기록("old-pending", -30, null);

        cleaner.deleteOldCompleted();

        assertThat(jdbcTemplate.queryForList("select listener_id from event_publication order by listener_id",
                String.class)).containsExactly("old-pending", "recent-done");
    }

    private void 기록(String listenerId, int publishedDaysAgo, Integer completedDaysAgo) {
        jdbcTemplate.update("insert into event_publication (id, listener_id, event_type, serialized_event, "
                        + "publication_date, completion_date) values (random_uuid(), ?, 'x', '{}', "
                        + "dateadd('DAY', ?, current_timestamp), "
                        + "case when ? is null then null else dateadd('DAY', ?, current_timestamp) end)",
                listenerId, publishedDaysAgo, completedDaysAgo, completedDaysAgo);
    }
}

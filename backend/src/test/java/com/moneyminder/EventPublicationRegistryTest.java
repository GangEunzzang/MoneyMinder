package com.moneyminder;

import static org.assertj.core.api.Assertions.assertThat;

import com.moneyminder.domain.account.user.application.port.in.dto.response.UserResult;
import com.moneyminder.domain.account.user.application.port.out.UserRepository;
import com.moneyminder.domain.account.user.application.service.UserService;
import com.moneyminder.domain.account.user.domain.event.UserRegistered;
import com.moneyminder.global.event.CompletedEventPublicationCleaner;
import java.util.Map;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.jdbc.core.JdbcTemplate;

@SpringBootTest
class EventPublicationRegistryTest {

    private static final String EMAIL = "outbox@moneyminder.com";

    @Autowired
    private UserService userService;

    @Autowired
    private UserRepository userRepository;

    @Autowired
    private CompletedEventPublicationCleaner cleaner;

    @Autowired
    private JdbcTemplate jdbcTemplate;

    @BeforeEach
    void setUp() {
        userRepository.deleteAllInBatch();
        jdbcTemplate.update("delete from event_publication");
    }

    @DisplayName("커밋 뒤에 듣는 리스너가 있는 이벤트는 발행 기록에 남고, 기록에는 회원 식별자만 있다.")
    @Test
    void whenTransactionalListenerExists_thenPublicationStoredWithoutPersonalData() {
        UserResult user = userService.registerSocial(EMAIL, "기록", "google", "g-outbox");

        Map<String, Object> row = jdbcTemplate.queryForMap("select event_type, serialized_event from event_publication");

        assertThat(row.get("event_type")).isEqualTo(UserRegistered.class.getName());
        assertThat((String) row.get("serialized_event"))
                .isEqualTo("{\"userId\":" + user.id() + "}")
                .doesNotContain(EMAIL, "기록");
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

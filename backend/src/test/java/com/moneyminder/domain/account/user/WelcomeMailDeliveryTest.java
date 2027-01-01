package com.moneyminder.domain.account.user;

import static org.assertj.core.api.Assertions.assertThat;
import static org.awaitility.Awaitility.await;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.times;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

import com.moneyminder.domain.account.user.adapter.out.persistence.repository.UserJpaRepository;
import com.moneyminder.domain.account.user.application.port.in.dto.request.UserServiceSignupReq;
import com.moneyminder.domain.account.user.application.port.out.UserRepository;
import com.moneyminder.domain.account.user.application.service.UserService;
import jakarta.mail.Session;
import jakarta.mail.internet.MimeMessage;
import java.time.Duration;
import java.util.Properties;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.test.mock.mockito.MockBean;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.mail.javamail.JavaMailSender;

@SpringBootTest(properties = "spring.mail.username=sender@moneyminder.com")
class WelcomeMailDeliveryTest {

    private static final String EMAIL = "welcome-delivery@moneyminder.com";

    @Autowired
    private UserService userService;

    @Autowired
    private UserRepository userRepository;

    @Autowired
    private UserJpaRepository userJpaRepository;

    @Autowired
    private JdbcTemplate jdbcTemplate;

    @MockBean
    private JavaMailSender mailSender;

    @BeforeEach
    void setUp() {
        userJpaRepository.deleteAllInBatch();
        jdbcTemplate.update("delete from event_publication");
        when(mailSender.createMimeMessage()).thenReturn(new MimeMessage(Session.getInstance(new Properties())));
    }

    @DisplayName("이메일로 가입하면 커밋 뒤 가입 축하 메일이 한 번 나가고 발행 기록이 완료된다.")
    @Test
    void whenEmailSignup_thenWelcomeMailSentOnceAndPublicationCompleted() {
        userService.signup(UserServiceSignupReq.builder()
                .email(EMAIL)
                .name("환영")
                .password("비밀번호")
                .build());

        await().atMost(Duration.ofSeconds(5)).until(() -> jdbcTemplate.queryForObject(
                "select count(*) from event_publication where completion_date is not null", Integer.class) == 1);

        assertThat(jdbcTemplate.queryForList("select event_type from event_publication", String.class))
                .containsExactly("com.moneyminder.domain.account.user.domain.event.UserEvent$Registered");
        verify(mailSender, times(1)).send(any(MimeMessage.class));
    }
}
